import {
  commentSchema,
  deliverySchema,
  reviewTextSchema,
  topicsSchema,
  type AddComment,
  type ChangeComment,
  type Comment,
  type Delivery,
} from "@porcelain/contracts";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { limitClaim, temporaryFolder, testDaemon, testRepository } from "../../testing.ts";

async function reviewed(status: Delivery["status"], whileSending: () => Promise<unknown> = noWork) {
  const daemon = testDaemon({
    deliver: async () => {
      await whileSending();
      return { status };
    },
  });
  const { root, git } = testRepository();
  const { id } = await daemon.review(root);
  const at = `/topics/${id}`;
  const post = async (path: string, body?: unknown) =>
    (await daemon.call("POST", `${at}${path}`, body)).json();
  const add = async (target: AddComment["target"] | object, body = "Why?") =>
    commentSchema.parse(await post("/comments", { target, body }));
  const change = async (comment: Comment, changes: ChangeComment) =>
    commentSchema.parse(
      await (await daemon.call("PATCH", `${at}/comments/${comment.id}`, changes)).json(),
    );
  const reply = async ({ id: commentId }: Comment, body: object) =>
    commentSchema.parse(await post(`/comments/${commentId}/reply`, body));
  const send = async () => deliverySchema.parse(await post("/send", {})).copyText;
  const check = async () => reviewTextSchema.parse(await post("/check")).text;
  const news = async () =>
    topicsSchema.parse(await (await daemon.call("GET", "/topics")).json()).topics[0]?.news;
  return { ...daemon, id, git, post, add, change, reply, send, check, news };
}

const noWork = async () => {};
const limitLine = { on: "lines", path: "src/retry.ts", startLine: 1, endLine: 1 } as const;

test("the agent is told exactly what each comment is about", async () => {
  const { post, add, send, call, id } = await reviewed("delivered");
  const picture = join(temporaryFolder(), "after.png");
  writeFileSync(picture, "");
  await post("/claims", { claims: [limitClaim] });
  const shot = { id: "shot", kind: "picture", title: "The banner", after: { path: picture } };
  await post("/evidence", { evidence: [shot] });
  await call("PUT", `/topics/${id}/explainer/explainer`, { html: "<p>Hi</p>", title: "The brief" });
  const lines = await add(limitLine, "Why 3?");
  await add({ ...limitLine, side: "before" }, "This was fine.");
  await add({ on: "evidence", evidenceId: "shot", side: "after", point: { x: 0.4, y: 0.25 } });
  await add({ on: "brief", quote: "It retries less." });
  await add({ on: "claim", claimId: "limit" });
  await add({ on: "topic" }, "Split this in two.");
  await add({ on: "topic", path: "src/retry.ts" }, "Rename this file.");
  const files = ["src/retry.ts", "docs/retry.md"];
  const group = { title: "Stop at three", summary: "The bank allows three.", files };
  await add({ on: "topic", group }, "Do this first.");
  await add({ on: "topic", group: { title: "", summary: "", files } }, "Why these?");
  const text = await send();
  expect(text).toContain(
    `Comment ${lines.id} on src/retry.ts:1-1\n  > export const limit = 3;\n  Why 3?`,
  );
  expect(text).toContain("before the change\n  > export const limit = 5;\n  This was fine.");
  expect(text).toContain(
    `the picture "The banner" (after, 40% from the left and 25% from the top)`,
  );
  expect(text).toContain('these words in the explainer "The brief"\n  > It retries less.');
  expect(text).toContain('the claim "Retries stop at 3"\n  > The limit went from 5 to 3.');
  expect(text).toContain("on the whole change\n  Split this in two.");
  expect(text).toContain("on the whole file src/retry.ts\n  Rename this file.");
  const named = "  > Files: src/retry.ts, docs/retry.md";
  expect(text).toContain(
    `on the group "Stop at three"\n  > The bank allows three.\n${named}\n  Do this first.`,
  );
  expect(text).toContain(`on the changed files that no group has\n${named}\n  Why these?`);
  expect(text).toContain(`porcelain comments reply <comment> --topic ${id}`);
});

test("a comment on something that isn't there is refused", async () => {
  const { post } = await reviewed("delivered");
  const refused = (target: object) => post("/comments", { target, body: "Why?" });
  expect(await refused({ ...limitLine, excerpt: "export const limit = 9;" })).toMatchObject({
    error: "file_changed",
  });
  for (const target of [
    { on: "claim", claimId: "gone" },
    { on: "evidence", evidenceId: "gone" },
    { on: "brief", quote: "Hi" },
  ]) {
    expect(await refused(target)).toEqual({ error: "not_found" });
  }
});

test("an answer comes back, and a follow-up reaches the agent with what was said", async () => {
  const { add, send, reply, change, post, store, id } = await reviewed("delivered");
  const comment = await add(limitLine, "Why 3?");
  await send();
  expect(await post("/send", {})).toEqual({ error: "nothing_to_send" });
  const answered = await reply(comment, { body: "The API allows 3.", done: true });
  expect(answered).toMatchObject({ done: true, messages: [{ body: "Why 3?" }, { by: "agent" }] });
  expect((await change(comment, { body: "Then say so." })).done).toBe(false);
  expect(await send()).toContain(
    "  Reviewer: Why 3?\n  You: The API allows 3.\n  Reviewer: Then say so.",
  );
  await reply(comment, { done: true });
  expect(store.comments.find(id, comment.id)).toMatchObject({ done: true, doneBy: "agent" });
  expect(await change(comment, { done: true })).toMatchObject({ done: true, doneBy: "person" });
});

test("the list of topics names an answer until the person has seen it", async () => {
  const { add, send, reply, change, news } = await reviewed("delivered");
  const comment = await add({ on: "topic" });
  await send();
  expect(await news()).toEqual({ asked: [], answered: [], failed: [] });
  await reply(comment, { done: true });
  expect(await news()).toEqual({ asked: [], answered: [comment.id], failed: [] });
  expect(await change(comment, { seen: true })).toMatchObject({ done: true, doneBy: "agent" });
  expect(await news()).toEqual({ asked: [], answered: [], failed: [] });
});

test("the list of topics names a comment that failed until the person settles it", async () => {
  const { add, send, change, news } = await reviewed("failed");
  const comment = await add({ on: "topic" });
  expect(await news()).toEqual({ asked: [], answered: [], failed: [] });
  await send();
  expect(await news()).toEqual({ asked: [], answered: [], failed: [comment.id] });
  await change(comment, { done: true });
  expect(await news()).toEqual({ asked: [], answered: [], failed: [] });
});

test("an answer that arrives while the message is still being sent is kept", async () => {
  const { add, send, reply, store, id } = await reviewed("delivered", async () => {
    await reply(comment, { body: "Done already.", done: true });
  });
  const comment = await add({ on: "topic" });
  await send();
  expect(store.comments.find(id, comment.id)).toMatchObject({
    done: true,
    messages: [{ body: "Why?" }, { body: "Done already." }],
  });
});

test("an agent nobody can wake finds what was sent, and never what is still being written", async () => {
  const { add, send, check, change, reply, call, post, id, store } = await reviewed("copy_only");
  await post("/claims", { claims: [limitClaim] });
  const { headSha } = store.topic(id);
  await call("PUT", `/topics/${id}/claims/limit/decision`, { choice: "approve", headSha });
  const comment = await add({ on: "topic" }, "Frist");
  expect(await check()).toBe("");
  await change(comment, { body: "First" });
  await send();
  await add({ on: "topic" }, "Still writing");
  const found = await check();
  expect(found).toContain("Approved: Retries stop at 3");
  expect(found).toContain("\n  First");
  expect(found).not.toMatch(/Frist|Still writing/);
  expect(await check()).toContain("\n  First");
  await reply(comment, { body: "Yes." });
  expect(await check()).toBe("");
});

test("removed lines can still be commented on after the merge", async () => {
  const { add, git } = await reviewed("delivered");
  git("switch", "--quiet", "main");
  git("merge", "--quiet", "--no-ff", "--message=Merge it", "feature");
  const { target } = await add({ ...limitLine, side: "before" });
  expect(target).toMatchObject({ excerpt: "export const limit = 5;" });
});

test("a question waits for the person, and goes back to the agent or is withdrawn", async () => {
  const { post, change, send, news, call, id } = await reviewed("delivered");
  const asked = { question: "Keep three tries?", choices: ["Three", "Five"], recommended: "Three" };
  expect(await post("/questions", { ...asked, recommended: "Nine" })).toMatchObject({
    error: "invalid_input",
  });
  const ask = async () => commentSchema.parse(await post("/questions", asked));
  const withdraw = async ({ id: questionId }: Comment) =>
    (await call("DELETE", `/topics/${id}/questions/${questionId}`)).status;
  const [first, second] = [await ask(), await ask()];
  expect(await withdraw(second)).toBe(204);
  await change(first, { seen: true });
  expect(await news()).toEqual({ asked: [first.id], answered: [], failed: [] });
  await change(first, { body: "Five" });
  expect(await news()).toEqual({ asked: [], answered: [], failed: [] });
  expect(await withdraw(first)).toBe(404);
  expect(await send()).toContain("You: Keep three tries?\n  Reviewer: Five");
});

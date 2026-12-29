import {
  commentSchema,
  topicDetailSchema,
  topicsSchema,
  type AgentTarget,
  type Delivery,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";

const inT3: AgentTarget = { kind: "t3", threadId: "thread-1" };

async function reviewed(
  answers: (Delivery["status"] | "needs_approval")[] = [],
  agentTarget = inT3,
) {
  const sent: string[] = [];
  const daemon = testDaemon({
    deliver: async (_target, text) => {
      sent.push(text);
      const answer = answers.shift() ?? "delivered";
      return answer === "needs_approval"
        ? { status: "failed", problem: answer }
        : { status: answer };
    },
  });
  const { root, commit } = testRepository();
  const { id, projectId, slug, headSha } = await daemon.review(root);
  await daemon.call("POST", "/topics", { projectId, slug, agentTarget });
  const at = `/topics/${id}`;
  const post = async (path: string, body?: unknown) =>
    (await daemon.call("POST", `${at}${path}`, body)).json();
  const ask = async (sha = headSha) =>
    (await daemon.call("PUT", `${at}/approval`, { headSha: sha })).json();
  const approve = async (sha?: string) => commentSchema.parse(await ask(sha));
  const comment = async (body: string) =>
    commentSchema.parse(await post("/comments", { target: { on: "topic" }, body }));
  const detail = async () => topicDetailSchema.parse(await (await daemon.call("GET", at)).json());
  const listed = async () =>
    topicsSchema.parse(await (await daemon.call("GET", "/topics")).json()).topics[0];
  return { ...daemon, at, commit, headSha, id, sent, post, ask, approve, comment, detail, listed };
}

const moreCode = { "src/retry.ts": "export const limit = 2;\n" };

test("an approval tells the session what was approved, and its answer comes back", async () => {
  const { approve, headSha, id, sent, post, detail, listed } = await reviewed();
  const approval = await approve();
  const sha = headSha.slice(0, 12);
  expect(sent).toEqual([
    `Review of "Fewer retries" at ${sha}

The reviewer approved this change at ${sha}. Finish it the way this project does. The approval doesn't cover new work after that commit.
The reviewer reads your answer in Porcelain. Say there what you did or what it waits for, such as "Merged" or "Waiting for checks", and again when that changes:
  porcelain comments reply ${approval.id} --topic ${id} --body '<your answer>'`,
  ]);
  expect((await listed())?.status).toBe("approved");
  await post(`/comments/${approval.id}/reply`, { body: "Merged." });
  const { topic, comments } = await detail();
  expect(topic.status).toBe("approved");
  expect(comments).toMatchObject([{ approves: headSha, messages: [{}, { body: "Merged." }] }]);
  expect((await listed())?.news.answered).toEqual([approval.id]);
});

test("pressing twice sends one approval", async () => {
  const { approve, sent } = await reviewed();
  const [first, second] = await Promise.all([approve(), approve()]);
  expect((await approve()).id).toBe(first.id);
  expect(second.id).toBe(first.id);
  expect(sent).toHaveLength(1);
});

test("an approval that didn't arrive isn't one until trying again delivers it", async () => {
  const { approve, sent, detail, listed } = await reviewed(["failed"]);
  const failed = await approve();
  expect(failed.messages[0]?.receivedAt).toBeUndefined();
  expect((await detail()).topic.status).toBe("open");
  expect(await listed()).toMatchObject({ status: "open", news: { failed: [failed.id] } });
  expect((await approve()).id).toBe(failed.id);
  expect(sent).toHaveLength(2);
  expect(await listed()).toMatchObject({ status: "approved", news: { failed: [] } });
});

test("an approval the session is holding for permission isn't sent again", async () => {
  const { approve, comment, post, sent, listed } = await reviewed(["needs_approval"]);
  const held = await approve();
  expect((await approve()).id).toBe(held.id);
  expect(sent).toHaveLength(1);
  await comment("Why 3?");
  await post("/send", { message: "" });
  expect(sent[1]).toContain("Why 3?");
  expect(sent[1]).not.toContain("approved this change");
  expect((await listed())?.status).toBe("open");
  await post(`/comments/${held.id}/reply`, { body: "Merged." });
  expect((await listed())?.status).toBe("approved");
});

test("an approval takes the comments and decisions that weren't sent with it", async () => {
  const { approve, comment, post, call, at, headSha, sent, store, id } = await reviewed();
  await post("/claims", { claims: [limitClaim] });
  await call("PUT", `${at}/claims/limit/decision`, { choice: "reject", note: "Keep 5.", headSha });
  const { id: commentId } = await comment("Say why in the README.");
  await approve();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain("First do what the decisions and comments below ask.");
  expect(sent[0]).toContain("Rejected: Retries stop at 3 (limit)\n  Keep 5.");
  expect(sent[0]).toContain(`Comment ${commentId} on the whole change\n  Say why in the README.`);
  expect(store.comments.find(id, commentId)?.messages[0]?.receivedAt).toBeDefined();
});

test("new commits end an approval, and only the new version can be approved again", async () => {
  const { approve, ask, commit, detail, sent } = await reviewed();
  const first = await approve();
  const newer = commit("Two retries", moreCode);
  const { topic, comments } = await detail();
  expect(topic.status).toBe("open");
  expect(comments).toMatchObject([{ id: first.id }]);
  expect(await ask()).toEqual({ error: "change_moved" });
  expect(sent).toHaveLength(1);
  const second = await approve(newer);
  expect(second.id).not.toBe(first.id);
  expect((await detail()).topic.status).toBe("approved");
});

test("an approval that never arrived is gone once the change moves", async () => {
  const { approve, comment, commit, detail, listed, post, sent } = await reviewed(["failed"]);
  await approve();
  commit("Two retries", moreCode);
  expect((await detail()).comments).toEqual([]);
  expect((await listed())?.news.failed).toEqual([]);
  await comment("Why 2?");
  await post("/send", {});
  expect(sent[1]).toContain("Why 2?");
  expect(sent[1]).not.toContain("approved this change");
});

test("a session nobody can wake has approved work only after it checks", async () => {
  const { approve, listed, post } = await reviewed(["copy_only"], { kind: "copy" });
  await approve();
  expect((await listed())?.status).toBe("open");
  expect(await post("/check")).toMatchObject({
    text: expect.stringContaining("Finish it the way"),
  });
  expect((await listed())?.status).toBe("approved");
});

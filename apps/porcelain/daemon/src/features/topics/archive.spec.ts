import {
  changesSchema,
  commentSchema,
  topicSchema,
  topicsSchema,
  type ReviewSettings,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import { keepComment } from "../comments/comments.ts";
import { tidyReview } from "./archive.ts";

const atOnce = { archiveAfterDays: 0, deleteAfterDays: null };

async function reviewed() {
  const repository = testRepository();
  const daemon = testDaemon();
  const { id } = await daemon.review(repository.root);
  const at = `/topics/${id}`;
  const read = async () => topicSchema.parse((await (await daemon.call("GET", at)).json()).topic);
  const listed = async () => {
    const { topics } = topicsSchema.parse(await (await daemon.call("GET", "/topics")).json());
    return topics.find((topic) => topic.id === id)!;
  };
  const archive = async (archived: boolean) => {
    await daemon.call("PUT", `${at}/archive`, { archived });
  };
  const merge = async () => {
    repository.git("switch", "--quiet", "main");
    repository.git("merge", "--quiet", "--no-ff", "--message=Merge", "feature");
    repository.git("switch", "--quiet", "feature");
    await read();
  };
  const settle = async (settings: ReviewSettings = atOnce) => {
    await tidyReview(daemon.context, id, settings);
    return (await read()).archivedAt !== null;
  };
  const mark = async (paths: readonly string[]) => {
    const { files } = changesSchema.parse(await (await daemon.call("GET", `${at}/changes`)).json());
    const marks = files.filter(({ path }) => paths.includes(path));
    await daemon.call("PUT", `${at}/changes/reviewed`, {
      scope: "topic",
      files: marks,
      reviewed: true,
    });
  };
  return { ...repository, ...daemon, id, at, read, listed, archive, merge, settle, mark };
}

test("archiving changes nothing else, and new commits bring the review back", async () => {
  const review = await reviewed();
  const before = await review.read();
  await review.archive(true);
  const archived = await review.read();
  const { version } = before;
  expect(archived).toEqual({ ...before, archivedAt: expect.any(String), version: version + 1 });
  review.git("switch", "--quiet", "--detach");
  expect((await review.read()).archivedAt).not.toBeNull();
  review.git("switch", "--quiet", "feature");
  review.commit("Wait longer", { "src/wait.ts": "export {};\n" });
  expect((await review.read()).archivedAt).toBeNull();

  await review.archive(true);
  const same = { projectId: before.projectId, slug: before.slug, worktreePath: review.root };
  const again = await review.call("POST", "/topics", same);
  expect(topicSchema.parse(await again.json()).archivedAt).not.toBeNull();
  review.commit("Wait less", { "src/wait.ts": "export const wait = 1;\n" });
  const next = await review.call("POST", "/topics", same);
  expect(topicSchema.parse(await next.json()).archivedAt).toBeNull();
});

test("a merged review is archived by itself, unless the person brought it back", async () => {
  const review = await reviewed();
  expect(await review.settle()).toBe(false);
  await review.archive(true);
  await review.archive(false);
  await review.merge();
  expect(await review.listed()).toMatchObject({ merged: true, archivedAt: null });
  expect(await review.settle()).toBe(true);
  await review.archive(false);
  expect(await review.settle()).toBe(false);
});

test("a merged review stays while an alert waits", async () => {
  const review = await reviewed();
  const target = { on: "topic" } as const;
  const { id } = keepComment(review.context, await review.read(), {
    target,
    body: "Nobody is told when it stops.",
    alert: { why: "Nothing reads the last error." },
  });
  await review.call("POST", `${review.at}/send`, { commentIds: [id] });
  await review.merge();
  expect(await review.settle()).toBe(false);
  expect(await review.listed()).toMatchObject({ alerts: 1 });
  await review.call("PATCH", `${review.at}/comments/${id}`, { done: true });
  expect(await review.listed()).toMatchObject({ alerts: 0 });
  expect(await review.settle()).toBe(true);
});

test("a merged review stays until a started reading is finished", async () => {
  const review = await reviewed();
  review.commit("Say when it stops", { "src/stop.ts": "export {};\n" });
  await review.read();
  await review.mark(["src/retry.ts"]);
  await review.merge();
  expect(await review.settle()).toBe(false);
  await review.mark(["src/stop.ts"]);
  expect(await review.settle()).toBe(true);
});

test("a comment keeps a merged review listed until it arrives, and its answer brings it back", async () => {
  const review = await reviewed();
  await review.merge();
  const comments = `${review.at}/comments`;
  const added = await review.call("POST", comments, { target: { on: "topic" }, body: "Why 3?" });
  const { id } = commentSchema.parse(await added.json());
  expect(await review.settle()).toBe(false);
  await review.call("POST", `${review.at}/send`, { commentIds: [id] });
  expect(await review.settle()).toBe(false);
  await review.call("POST", `${review.at}/check`);
  expect(await review.settle()).toBe(true);
  await review.call("POST", `${comments}/${id}/reply`, { body: "The bank allows 3." });
  expect((await review.read()).archivedAt).toBeNull();
  expect(await review.settle()).toBe(false);
  await review.call("PATCH", `${comments}/${id}`, { seen: true });
  expect(await review.settle()).toBe(true);
});

test("only merged reviews are archived and deleted with time, when the person chose so", async () => {
  const review = await reviewed();
  const later = (days: number) => {
    const at = new Date(Date.parse("2026-01-05T12:00:00.000Z") + days * 24 * 60 * 60 * 1000);
    review.context.now = () => at.toISOString();
  };
  const never = { archiveAfterDays: null, deleteAfterDays: null };
  const weekThenMonth = { archiveAfterDays: 7, deleteAfterDays: 30 };
  later(100);
  expect(await review.settle(weekThenMonth)).toBe(false);
  await review.archive(true);
  later(200);
  expect(await review.settle(weekThenMonth)).toBe(true);

  await review.merge();
  await review.archive(false);
  review.store.changeTopic(review.id, () => ({
    broughtBack: false,
    updatedAt: review.context.now(),
  }));
  later(206);
  expect(await review.settle(weekThenMonth)).toBe(false);
  later(208);
  expect(await review.settle(never)).toBe(false);
  expect(await review.settle(weekThenMonth)).toBe(true);
  later(237);
  expect(await review.settle(weekThenMonth)).toBe(true);
  expect(review.git("for-each-ref", "refs/porcelain-v2")).toContain(review.id);
  later(239);
  await tidyReview(review.context, review.id, weekThenMonth);
  expect((await review.call("GET", review.at)).status).toBe(404);
  expect(review.git("for-each-ref", "refs/porcelain-v2")).toBe("");
});

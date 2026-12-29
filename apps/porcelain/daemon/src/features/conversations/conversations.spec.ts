import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileSchema, shownConversationSchema } from "@porcelain/contracts";
import { expect, test, vi } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import type { AskChecker } from "../claims/checker.ts";

const limit = {
  path: "src/retry.ts",
  startLine: 1,
  endLine: 1,
  firstLine: "export const limit = 3;",
  note: "Three tries",
};

const answered = { answer: "It tries three times.", places: [limit], commits: [] };

async function asking(answer: (prompt: string) => unknown = () => answered) {
  const repository = testRepository();
  const prompts: string[] = [];
  const roots: string[] = [];
  const askChecker: AskChecker = async ({ root, prompt, schema }) => {
    prompts.push(prompt);
    roots.push(root);
    const value = answer(prompt);
    return value === undefined
      ? { checkedBy: null, value: null, problem: "checker_timed_out" }
      : { checkedBy: "claude", value: schema.parse(value), problem: null };
  };
  const daemon = testDaemon({ askChecker });
  const { id: topicId, projectId } = await daemon.review(repository.root);
  const at = `/projects/${projectId}`;
  const read = async (from?: string) =>
    shownConversationSchema.parse(
      await (
        await daemon.call("GET", `${at}/conversation${from ? `?topicId=${from}` : ""}`)
      ).json(),
    );
  const settled = async (from?: string) => {
    await vi.waitFor(async () => {
      expect((await read(from)).questions.some(({ working }) => working)).toBe(false);
    });
    return read(from);
  };
  const ask = async (question: string, more: object = {}) => {
    const { status } = await daemon.call("POST", `${at}/questions`, { question, ...more });
    expect(status).toBe(204);
    return settled("topicId" in more ? topicId : undefined);
  };
  return { ...repository, ...daemon, topicId, at, prompts, roots, read, settled, ask };
}

test("an answer shows only the lines and commits Git confirms", async () => {
  const made: { sha?: string } = {};
  const { git, topicId, ask } = await asking(() => ({
    answer: "It tries three times.",
    places: [
      { ...limit, startLine: 9, endLine: 9 },
      { ...limit, firstLine: "export const limit = 9;" },
      { ...limit, path: "src/made-up.ts" },
      { ...limit, path: "../secret.txt" },
    ],
    commits: [
      { sha: made.sha, note: "Lowered it" },
      { sha: "0123456789abcdef", note: "Made up" },
      { sha: "--all", note: "Not a commit" },
    ],
  }));
  made.sha = git("rev-parse", "--short", "HEAD");
  const { questions } = await ask("How often does it try?", { topicId });
  expect(questions).toMatchObject([
    {
      answer: "It tries three times.",
      answeredBy: "claude",
      places: [{ path: "src/retry.ts", startLine: 1, endLine: 1, foundIn: "now" }],
      commits: [{ sha: git("rev-parse", "HEAD"), subject: "Lower the retry limit" }],
    },
  ]);
  expect(questions[0]?.places).toHaveLength(1);
  expect(questions[0]?.commits).toHaveLength(1);
});

test("the conversation is the project's: the same in a review and outside it", async () => {
  const { topicId, ask, read, prompts, published, at } = await asking();
  await ask("How often does it try?", {
    topicId,
    lookingAt: { path: "src/retry.ts", startLine: 1, endLine: 2 },
  });
  expect(prompts[0]).toContain("They are reviewing this change: Fewer retries");
  expect(prompts[0]).toContain("On their screen: src/retry.ts, lines 1 to 2");
  await ask("Why?");
  expect(prompts[1]).toContain("aren't reviewing a change");
  expect(prompts[1]).toContain("Question: How often does it try?\nAnswer: It tries three times.");
  const inReview = await read(topicId);
  expect(inReview.questions.map(({ question }) => question)).toEqual([
    "How often does it try?",
    "Why?",
  ]);
  expect((await read()).conversation).toEqual(inReview.conversation);
  const projectId = at.split("/").at(-1);
  expect(published).toContainEqual({ type: "conversation.updated", projectId });
});

test("lines from a review open as they were answered where the code is different", async () => {
  const { topicId, ask, read, call, at, git, write, commit } = await asking();
  await ask("How often does it try?", { topicId });
  const [there] = (await read()).questions;
  expect(there?.places).toMatchObject([{ startLine: 1, foundIn: "answered" }]);
  const file = async (query: string) =>
    fileSchema.parse(await (await call("GET", `${at}/file?path=src/retry.ts${query}`)).json());
  expect((await file("")).content).toContain("limit = 5");
  expect((await file(`&commit=${there?.headSha}`)).content).toContain("limit = 3");

  commit("Say what the limit is", {
    "src/retry.ts": "// tries\n\nexport const limit = 3;\nexport const wait = 100;\n",
  });
  expect((await read(topicId)).questions[0]?.places).toMatchObject([
    { startLine: 3, endLine: 3, foundIn: "now" },
  ]);
  git("switch", "--quiet", "feature");
  write("src/retry.ts", "export const limit = 3; // for now\n");
  const { questions } = await ask("And now?", { topicId });
  expect(questions[1]?.places).toEqual([]);
});

test("a question about the project reads the default branch, and leaves no copy", async () => {
  const { ask, roots, root, git } = await asking(() => ({
    ...answered,
    places: [{ ...limit, firstLine: "export const limit = 5;" }],
  }));
  const { questions } = await ask("How often does it try?");
  expect(questions[0]).toMatchObject({
    headSha: git("rev-parse", "main"),
    places: [{ startLine: 1, foundIn: "now" }],
  });
  expect(roots[0]).not.toBe(root);
  expect(existsSync(join(roots[0]!, "src/retry.ts"))).toBe(false);
});

test("a question without an answer can be asked again", async () => {
  const answers = [undefined, answered];
  const { topicId, ask, call, at, settled } = await asking(() => answers.shift());
  const { questions } = await ask("How often does it try?", { topicId });
  expect(questions).toMatchObject([{ answer: null, problem: "checker_timed_out" }]);
  const again = `${at}/questions/${questions[0]?.id}/retry`;
  expect((await call("POST", again)).status).toBe(204);
  expect((await settled(topicId)).questions).toMatchObject([
    { id: questions[0]?.id, answer: "It tries three times.", problem: null },
  ]);
  expect((await call("POST", again)).status).toBe(404);
});

test("a new conversation starts empty and forgets the earlier questions", async () => {
  const { ask, call, at, read, prompts } = await asking();
  const { conversation } = await ask("How often does it try?");
  await call("POST", `${at}/conversations`);
  const started = await read();
  expect(started.conversation?.id).not.toBe(conversation?.id);
  expect(started.questions).toEqual([]);
  await call("POST", `${at}/conversations`);
  expect((await read()).conversation).toEqual(started.conversation);
  await ask("Why?");
  expect(prompts[1]).not.toContain("How often does it try?");
});

test("a review of another project is refused", async () => {
  const { call, topicId } = await asking();
  const { id } = await (
    await call("POST", "/projects", { name: "Other", repoPath: testRepository().root })
  ).json();
  const question = { question: "How often does it try?", topicId };
  expect((await call("POST", `/projects/${id}/questions`, question)).status).toBe(404);
});

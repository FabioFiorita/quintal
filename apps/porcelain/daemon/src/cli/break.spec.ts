import { createServer } from "node:net";
import { once } from "node:events";
import { changesSchema, projectSchema, topicSchema } from "@porcelain/contracts";
import { expect, onTestFinished, test, vi } from "vitest";
import type { AskChecker } from "../features/claims/checker.ts";
import { startDaemon } from "../start.ts";
import { temporaryFolder, testRepository } from "../testing.ts";
import type { RunTests } from "./box.ts";
import { breakChange } from "./break.ts";
import { connect } from "./client.ts";

const [limit, wait, note] = [
  { path: "src/retry.ts", line: 1, was: "export const limit = 4;" },
  { path: "src/retry.ts", line: 2, was: "export const wait = 200;" },
  { path: "src/note.ts", line: 1, was: 'export const note = "Slow";' },
];
const breaks = [
  { ...note, becomes: 'export const note = "";', text: "Nobody reads why it is slow." },
  { ...limit, becomes: "export const limit = 400;", text: "It tries 400 times." },
  { ...wait, becomes: "", text: "It never waits." },
];

const seconds = { cut: false, took: 1, output: "" };
const onlyTheLimit: RunTests = async (_limit, broken = []) => ({
  ...seconds,
  passed: broken.every(({ file, content }) => file.includes("note") || content.includes(limit.was)),
});

async function change() {
  const { root, commit } = testRepository();
  commit("Four tries", {
    [limit.path]: `${limit.was}\n${wait.was}\n`,
    [note.path]: `${note.was}\n`,
  });
  const askChecker: AskChecker = async ({ schema }) => ({
    checkedBy: "claude",
    value: schema.parse({ breaks }),
    problem: null,
  });
  const dataDir = temporaryFolder();
  const { stop } = await startDaemon({ host: "127.0.0.1", port: "0", dataDir }, { askChecker });
  onTestFinished(stop);
  vi.stubEnv("PORCELAIN_DATA_DIR", dataDir);
  onTestFinished(() => void vi.unstubAllEnvs());
  const daemon = connect();
  const { id: projectId } = await daemon.call(projectSchema, "POST", "/projects", {
    name: "Retry",
    repoPath: root,
  });
  const saved = { projectId, slug: "retry", title: "Four tries", baseRef: "main" };
  const topic = await daemon.call(topicSchema, "POST", "/topics", saved);
  const read = () => daemon.call(changesSchema, "GET", `/topics/${topic.id}/changes`);
  return {
    url: daemon.url,
    tryWith: (runTests: RunTests) => breakChange(daemon, topic, "npm test", runTests),
    counted: async () => (await read()).breaks?.map(({ text, noticed }) => ({ text, noticed })),
  };
}

test("a break counts only when the tests open its file, whether or not they notice", async () => {
  const { tryWith, counted } = await change();
  expect(await tryWith(onlyTheLimit)).toMatchObject({
    noticed: [{ text: "It tries 400 times." }],
    unnoticed: [{ text: "It never waits." }],
    notReached: [{ text: "Nobody reads why it is slow." }],
  });
  expect(await counted()).toEqual([
    { text: "It tries 400 times.", noticed: true },
    { text: "It never waits.", noticed: false },
  ]);
});

test("tests that already fail, never open the change or never end leave the review as it was", async () => {
  const { tryWith, counted, url } = await change();
  const failing = { ...seconds, passed: false, output: "no database" };
  await expect(tryWith(async () => failing)).rejects.toThrow("no database");
  const slow = { ...seconds, passed: false, cut: true };
  await expect(tryWith(async () => slow)).rejects.toThrow("too long");
  expect(await tryWith(async () => ({ ...seconds, passed: true }))).toMatchObject({
    unnoticed: [],
    notReached: breaks.map(({ text }) => ({ text })),
  });
  const other = createServer().listen(`\0porcelain-break ${url}`);
  await once(other, "listening");
  onTestFinished(() => void other.close());
  await expect(tryWith(onlyTheLimit)).rejects.toThrow("Another change is being tried");
  expect(await counted()).toBeUndefined();
});

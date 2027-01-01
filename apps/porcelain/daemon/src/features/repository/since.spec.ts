import { rmSync } from "node:fs";
import { join } from "node:path";
import {
  changesSchema,
  commentSchema,
  fileDiffSchema,
  topicDetailSchema,
} from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

const path = "src/pier.ts";
const text = (lines: Record<number, string> = {}, length = 30) =>
  Array.from(
    { length },
    (_, at) => `${lines[at + 1] ?? `const line${at + 1} = ${at + 1};`}\n`,
  ).join("");

async function read() {
  const repository = testRepository();
  const { git, commit, root } = repository;
  git("switch", "--quiet", "main");
  commit("Build the pier", { [path]: text() });
  git("switch", "--quiet", "feature");
  git("rebase", "--quiet", "main");
  commit("Lengthen the pier", { [path]: text({ 2: "const first = 1;", 28: "const last = 1;" }) });
  const { call, review } = testDaemon();
  const { id } = await review(root);
  const at = `/topics/${id}`;
  const files = async () =>
    changesSchema.parse(await (await call("GET", `${at}/changes`)).json()).files;
  const file = async (name = path) => (await files()).find((one) => one.path === name);
  const mark = async (reviewed = true) => {
    const marked = (await files()).map(({ path: name, fingerprint }) => ({
      path: name,
      fingerprint,
    }));
    await call("PUT", `${at}/changes/reviewed`, { scope: "topic", reviewed, files: marked });
  };
  const diff = async (name = path, comment = "") => {
    const query = new URLSearchParams({ path: name, ...(comment ? { comment } : {}) });
    return fileDiffSchema.parse(await (await call("GET", `${at}/changes/file?${query}`)).json());
  };
  const since = async (name = path, comment = "") => {
    const { since: found } = await diff(name, comment);
    return found && { from: found.from, lines: edits(found.patch) };
  };
  const comment = async (target: object = { on: "topic", path }) =>
    commentSchema.parse(
      await (await call("POST", `${at}/comments`, { target, body: "Why?" })).json(),
    );
  const say = (commentId: string, body: string) =>
    call("PATCH", `${at}/comments/${commentId}`, { body });
  return { ...repository, call, at, file, mark, diff, since, comment, say };
}

const edits = (patch: string) => patch.split("\n").filter((line) => /^[+-](?![+-])/.test(line));
const mine = { 2: "const first = 1;", 28: "const last = 1;" };
const fixed = text({ ...mine, 15: "const middle = 1;" });
const theFix = ["-const line15 = 15;", "+const middle = 1;"];

test("a file edited after its mark comes back with only the new lines", async () => {
  const { file, mark, since, diff, commit, write } = await read();
  expect(await file()).toMatchObject({ reviewed: false, returned: false });
  expect(await since()).toBeNull();
  await mark();
  expect(await file()).toMatchObject({ reviewed: true, returned: false });
  expect(await since()).toBeNull();
  write(path, fixed);
  expect(await since()).toEqual({ from: "mark", lines: theFix });
  commit("Fix the middle", { [path]: fixed });
  expect(await file()).toMatchObject({ reviewed: false, returned: true });
  expect(await since()).toEqual({ from: "mark", lines: theFix });
  expect(edits((await diff()).patch)).toHaveLength(6);
  await mark(false);
  expect(await file()).toMatchObject({ reviewed: false, returned: false });
  expect(await since()).toBeNull();
});

test("a fix that is reverted leaves the file reviewed", async () => {
  const { file, mark, since, commit, git } = await read();
  await mark();
  commit("Fix the middle", { [path]: fixed });
  git("revert", "--no-edit", "HEAD");
  expect(await file()).toMatchObject({ reviewed: true, returned: false });
  expect(await since()).toBeNull();
});

test("a renamed file keeps what was read under its old name", async () => {
  const { file, mark, since, commit, git } = await read();
  await mark();
  git("mv", path, "src/jetty.ts");
  commit("Call it a jetty", {});
  expect(await file("src/jetty.ts")).toMatchObject({ reviewed: false, returned: true });
  expect(await since("src/jetty.ts")).toEqual({ from: "mark", lines: [] });
  commit("Fix the middle", { "src/jetty.ts": fixed });
  expect(await since("src/jetty.ts")).toEqual({ from: "mark", lines: theFix });
});

test("a rebase shows only the fix, and the whole change when the base edited the file too", async () => {
  const { file, mark, since, diff, commit, git } = await read();
  await mark();
  commit("Fix the middle", { [path]: fixed });
  const onto = (files: Record<string, string>) => {
    git("switch", "--quiet", "main");
    commit("Somebody else's work", files);
    git("switch", "--quiet", "feature");
    git("rebase", "--quiet", "main");
  };
  onto({ "docs/notes.md": "Other notes\n" });
  expect(await since()).toEqual({ from: "mark", lines: theFix });
  onto({ [path]: text({ 8: "const theirs = 1;" }) });
  expect(await file()).toMatchObject({ reviewed: false, returned: true });
  expect(await since()).toBeNull();
  const { patch } = await diff();
  expect(edits(patch)).toHaveLength(6);
  expect(patch).not.toContain("+const theirs");
});

test("an open page hears that part of the change was merged", async () => {
  const { at, call, file, git } = await read();
  const version = async () =>
    topicDetailSchema.parse(await (await call("GET", at)).json()).topic.version;
  await file();
  const before = await version();
  git("branch", "--force", "main", "feature~1");
  await file();
  expect(await version()).toBeGreaterThan(before);
});

test("text that Git no longer has shows the whole change", async () => {
  const { root, file, mark, since, diff, commit, git } = await read();
  await mark();
  const blob = git("rev-parse", `HEAD:${path}`);
  commit("Fix the middle", { [path]: fixed });
  rmSync(join(root, ".git/objects", blob.slice(0, 2), blob.slice(2)));
  expect(await file()).toMatchObject({ returned: true });
  expect(await since()).toBeNull();
  expect(edits((await diff()).patch)).toHaveLength(6);
});

test("a file marked before it was committed still shows only the new lines", async () => {
  const { mark, since, commit, write, git } = await read();
  write(path, fixed);
  write("src/new buoy.ts", text({}, 5));
  await mark();
  expect(git("status", "--porcelain", "--untracked-files=all").split("\n")).toHaveLength(2);
  commit("Finish", {
    [path]: `${fixed}const end = 1;\n`,
    "src/new buoy.ts": text({ 3: "const red = 1;" }, 5),
  });
  expect(await since()).toEqual({ from: "mark", lines: ["+const end = 1;"] });
  expect(await since("src/new buoy.ts")).toEqual({
    from: "mark",
    lines: ["-const line3 = 3;", "+const red = 1;"],
  });
});

test("a deleted file shows the whole change", async () => {
  const { file, mark, since, git, commit } = await read();
  await mark();
  git("rm", "--quiet", path);
  commit("Remove the pier", {});
  expect(await file()).toMatchObject({ status: "deleted", returned: true });
  expect(await since()).toBeNull();
});

test("a comment shows what changed since the person last wrote in it, marked or not", async () => {
  const { mark, since, comment, say, commit } = await read();
  const { id } = await comment();
  expect(await since(path, id)).toBeNull();
  commit("Fix the middle", { [path]: fixed });
  expect(await since(path, id)).toEqual({ from: "comment", lines: theFix });
  expect(await since()).toBeNull();
  await mark();
  expect(await since(path, id)).toEqual({ from: "comment", lines: theFix });
  await say(id, "Longer, please.");
  expect(await since(path, id)).toBeNull();
  commit("Lengthen it", { [path]: `${fixed}const end = 1;\n` });
  expect(await since(path, id)).toEqual({ from: "comment", lines: ["+const end = 1;"] });
  expect(await since("src/retry.ts", id)).toBeNull();
});

test("a line that a fix removed can be commented on where it stood", async () => {
  const { comment, commit, call, at } = await read();
  commit("Fix the middle", { [path]: fixed });
  const excerpt = "const line15 = 15;";
  const target = { on: "lines", path, side: "after", startLine: 15, endLine: 15, excerpt };
  expect((await comment({ ...target, earlier: true })).target).toMatchObject({ excerpt });
  const { copyText } = await (await call("POST", `${at}/send`, {})).json();
  expect(copyText).toContain(`lines that a later edit removed near ${path}:15-15\n  > ${excerpt}`);
});

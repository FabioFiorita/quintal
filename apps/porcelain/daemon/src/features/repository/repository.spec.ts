import { symlinkSync } from "node:fs";
import { join } from "node:path";
import {
  changesSchema,
  commitDetailSchema,
  fileDiffSchema,
  pullSchema,
  treeSchema,
} from "@porcelain/contracts";
import { describe, expect, test } from "vitest";
import { temporaryFolder, testDaemon, testRepository } from "../../testing.ts";

async function reviewed() {
  const repository = testRepository();
  const { call, review, store } = testDaemon();
  const topic = await review(repository.root);
  const read = async (path: string) => (await call("GET", `/topics/${topic.id}${path}`)).json();
  const change = (method: string, path: string, body: unknown = {}) =>
    call(method, `/topics/${topic.id}${path}`, body);
  return { ...repository, topic, read, change, store };
}

describe("reading a change", () => {
  test("lists what the branch and the worktree changed", async () => {
    const { read, write } = await reviewed();
    write("docs/new file.md", "one\ntwo\n");
    const { files } = changesSchema.parse(await read("/changes"));
    expect(files).toEqual([
      expect.objectContaining({ path: "docs/new file.md", status: "untracked", additions: 2 }),
      expect.objectContaining({
        path: "src/retry.ts",
        status: "modified",
        additions: 1,
        deletions: 1,
      }),
    ]);
    const working = changesSchema.parse(await read("/changes?scope=working"));
    expect(working.files.map(({ path }) => path)).toEqual(["docs/new file.md"]);
  });

  test("a reviewed file waits again once it changes, and not when the same text is committed", async () => {
    const { read, change, write, commit } = await reviewed();
    write("docs/new.md", "one\n");
    const waiting = async () => {
      const { files } = changesSchema.parse(await read("/changes"));
      return files.filter((file) => !file.reviewed).map(({ path }) => path);
    };
    const mark = async (isReviewed: boolean) => {
      const { files } = changesSchema.parse(await read("/changes"));
      const marked = files.map(({ path, fingerprint }) => ({ path, fingerprint }));
      const body = { scope: "topic", reviewed: isReviewed, files: marked };
      expect((await change("PUT", "/changes/reviewed", body)).status).toBe(204);
    };
    expect(await waiting()).toEqual(["docs/new.md", "src/retry.ts"]);
    await mark(true);
    expect(await waiting()).toEqual([]);
    commit("Write the notes", { "docs/new.md": "one\n" });
    expect(await waiting()).toEqual([]);
    write("src/retry.ts", "export const limit = 4;\n");
    expect(await waiting()).toEqual(["src/retry.ts"]);
    const { files } = changesSchema.parse(await read("/changes"));
    expect(files.filter(({ returned }) => returned)).toMatchObject([{ path: "src/retry.ts" }]);
    await mark(false);
    expect(await waiting()).toEqual(["docs/new.md", "src/retry.ts"]);
  });

  test("gives one file's patch and its whole text on both sides, renamed or not", async () => {
    const { read, git } = await reviewed();
    git("mv", "src/retry.ts", "src/again.ts");
    const diff = fileDiffSchema.parse(await read("/changes/file?path=src/again.ts"));
    expect(diff.file).toMatchObject({ status: "renamed", oldPath: "src/retry.ts" });
    expect(diff.before).toMatch(/limit = 5/);
    expect(diff.after).toMatch(/limit = 3/);
    expect(diff.patch).toContain("+export const limit = 3;");
  });

  test("opens each kind of change by its own path, and nothing that didn't change", async () => {
    const { read, write, git, commit } = await reviewed();
    commit("Add a guide", { "docs/guide.md": "one\ntwo\n" });
    write("docs/guide/deep.md", "not this one\n");
    write("docs/new.md", "new\n");
    git("rm", "--quiet", "docs/notes.md");
    const { files } = changesSchema.parse(await read("/changes"));
    expect(files.map(({ status }) => status)).toEqual([
      "added",
      "untracked",
      "untracked",
      "deleted",
      "modified",
    ]);
    for (const file of files) {
      const alone = fileDiffSchema.parse(await read(`/changes/file?path=${file.path}`));
      expect(file).toMatchObject(alone.file);
    }
    expect(await read("/changes/file?path=docs")).toEqual({ error: "not_found" });
  });

  test("what Git ignores can't be read or quoted, and an untracked file can", async () => {
    const { read, change, write, commit } = await reviewed();
    commit("Ignore the secrets", { ".gitignore": ".env\n" });
    write(".env", "KEY=secret\n");
    write("src/new.ts", "export {};\n");
    const quote = async (path: string) => {
      const target = { on: "lines", path, startLine: 1, endLine: 1 };
      return (await change("POST", "/comments", { target, body: "Why?" })).json();
    };
    expect(await read("/file?path=.env")).toEqual({ error: "not_found" });
    expect(await read("/changes/file?path=.env")).toEqual({ error: "not_found" });
    expect(await quote(".env")).toEqual({
      error: "file_changed",
      detail: ".env can't be read (not_found).",
    });
    expect(await read("/file?path=src/new.ts")).toMatchObject({ content: "export {};\n" });
    expect(await quote("src/new.ts")).toMatchObject({ target: { excerpt: "export {};" } });
  });

  test("reads the tree and one commit", async () => {
    const { read, topic } = await reviewed();
    expect(treeSchema.parse(await read("/tree")).paths).toEqual(["docs/notes.md", "src/retry.ts"]);
    const detail = commitDetailSchema.parse(await read(`/commits/${topic.headSha}`));
    expect(detail.commit.subject).toBe("Lower the retry limit");
    expect(detail.files.map(({ path }) => path)).toEqual(["src/retry.ts"]);
    expect(detail.patch).toContain("-export const limit = 5;");
  });
});

describe("changing the worktree", () => {
  test("refuses every path that leaves the worktree or enters .git", async () => {
    const { root, write, read } = await reviewed();
    const outside = temporaryFolder();
    symlinkSync(outside, join(root, "way-out"));
    symlinkSync(join(root, ".git"), join(root, "way-in"));
    write("../secret.txt", "secret");
    symlinkSync("../secret.txt", join(root, "link.txt"));
    const paths = [
      "../secret.txt",
      "docs/../../secret.txt",
      join(root, "docs/notes.md"),
      ".git/config",
      ".GIT/config",
      "docs/.git/config",
      "way-out/file.txt",
      "way-in/config",
    ];
    for (const path of paths) {
      expect(await read(`/file?path=${encodeURIComponent(path)}`), path).toEqual({
        error: "not_found",
      });
    }
    expect(await read("/file?path=link.txt")).toMatchObject({ content: "../secret.txt" });
  });

  test("refuses every change while the worktree is on another branch, and reads its own", async () => {
    const { change, read, write, git, store, topic } = await reviewed();
    git("switch", "--quiet", "main");
    write("docs/notes.md", "Somebody else's work\n");
    for (const path of ["/pull", "/changes/read"]) {
      const refused = await change("POST", path);
      expect(refused.status, path).toBe(409);
      expect(await refused.json(), path).toEqual({
        error: "wrong_branch",
        detail: "main != feature",
      });
    }
    expect(git("status", "--porcelain")).toBe("M docs/notes.md");
    const { files } = changesSchema.parse(await read("/changes"));
    expect(files.map(({ path }) => path)).toEqual(["src/retry.ts"]);
    expect(store.topic(topic.id)).toMatchObject({
      branch: "feature",
      checkedOutBranch: "main",
      headSha: topic.headSha,
    });
    git("switch", "--quiet", "--merge", "feature");
    await read("");
    expect(store.topic(topic.id).checkedOutBranch).toBe("feature");
  });

  test("offers to pull only when Git can fast-forward", async () => {
    const { change, read, git, commit } = await reviewed();
    const waits = async () => pullSchema.parse(await read("/pull")).waiting;
    expect(await waits()).toBe(false);
    const origin = temporaryFolder();
    git("init", "--quiet", "--bare", origin);
    git("remote", "add", "origin", origin);
    expect(await waits()).toBe(false);
    const theirs = commit("Theirs", { "theirs.md": "1\n" });
    git("push", "--quiet", "origin", "feature");
    expect(await waits()).toBe(false);
    git("reset", "--quiet", "--hard", "HEAD~1");
    expect(await waits()).toBe(true);
    expect(await (await change("POST", "/pull")).json()).toEqual({ headSha: theirs });
    expect(await waits()).toBe(false);

    const elsewhere = temporaryFolder();
    git("clone", "--quiet", "--branch=feature", origin, elsewhere);
    git("-C", elsewhere, "commit", "--quiet", "--allow-empty", "--message=Next");
    git("-C", elsewhere, "push", "--quiet", "origin", "feature");
    expect(await waits()).toBe(true);
    const mine = commit("Mine", { "mine.md": "1\n" });
    expect((await change("POST", "/pull")).status).toBe(409);
    expect(git("rev-parse", "HEAD")).toBe(mine);
    expect(await waits()).toBe(false);
  });
});

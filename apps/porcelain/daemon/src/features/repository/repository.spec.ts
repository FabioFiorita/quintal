import { readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import {
  changesSchema,
  commitDetailSchema,
  commitLogSchema,
  discardedSchema,
  fileDiffSchema,
  fileSchema,
  treeSchema,
} from "@porcelain/contracts";
import { describe, expect, test } from "vitest";
import { limitClaim, temporaryFolder, testDaemon, testRepository } from "../../testing.ts";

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
  test("lists what the branch and the worktree changed, grouped by the claim that cites it", async () => {
    const { read, change, write } = await reviewed();
    await change("POST", "/claims", { claims: [limitClaim] });
    write("docs/new file.md", "one\ntwo\n");
    const { files, groups } = changesSchema.parse(await read("/changes"));
    expect(files).toEqual([
      expect.objectContaining({ path: "docs/new file.md", status: "untracked", additions: 2 }),
      expect.objectContaining({
        path: "src/retry.ts",
        status: "modified",
        additions: 1,
        deletions: 1,
      }),
    ]);
    expect(groups).toEqual([
      { title: "Retries stop at 3", claimId: "limit", paths: ["src/retry.ts"] },
      { title: "docs", claimId: null, paths: ["docs/new file.md"] },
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

  test("reads the tree, the log and one commit", async () => {
    const { read, topic } = await reviewed();
    expect(treeSchema.parse(await read("/tree")).paths).toEqual(["docs/notes.md", "src/retry.ts"]);
    const { commits, hasMore } = commitLogSchema.parse(await read("/log?limit=1"));
    expect(commits).toMatchObject([{ sha: topic.headSha, subject: "Lower the retry limit" }]);
    expect(hasMore).toBe(true);
    const detail = commitDetailSchema.parse(await read(`/commits/${topic.headSha}`));
    expect(detail.files.map(({ path }) => path)).toEqual(["src/retry.ts"]);
    expect(detail.patch).toContain("-export const limit = 5;");
  });
});

describe("changing the worktree", () => {
  test("saves a small edit, unless the file changed since it was read", async () => {
    const { read, change, write, root } = await reviewed();
    const file = fileSchema.parse(await read("/file?path=docs/notes.md"));
    const saved = await change("PUT", "/file", { ...file, content: "Better notes\n" });
    expect(saved.status).toBe(200);
    expect(readFileSync(join(root, file.path), "utf8")).toBe("Better notes\n");
    write(file.path, "Somebody else's notes\n");
    const late = await change("PUT", "/file", { ...file, content: "Mine\n" });
    expect(await late.json()).toEqual({ error: "file_changed" });
    expect(readFileSync(join(root, file.path), "utf8")).toBe("Somebody else's notes\n");
  });

  test("refuses every path that leaves the worktree or enters .git", async () => {
    const { change, root, write, topic, read } = await reviewed();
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
      const refused = await change("PUT", "/file", { path, content: "x", hash: "x" });
      expect(refused.status, path).toBe(403);
      expect(await read(`/file?path=${encodeURIComponent(path)}`), path).toEqual({
        error: "forbidden_path",
      });
    }
    expect(await read("/file?path=link.txt")).toMatchObject({ content: "../secret.txt" });
    const throughLink = { path: "link.txt", content: "x", hash: "x" };
    expect((await change("PUT", "/file", throughLink)).status).toBe(403);
    expect(readFileSync(join(root, "../secret.txt"), "utf8")).toBe("secret");
    expect((await change("POST", "/discard", { paths: ["../secret.txt"] })).status).toBe(404);
    expect(topic.worktreePath).toBe(root);
  });

  test("commits only the chosen files, then pushes the branch to its own name", async () => {
    const { change, write, git, store, topic } = await reviewed();
    const origin = temporaryFolder();
    git("init", "--quiet", "--bare", origin);
    git("remote", "add", "origin", origin);
    write("docs/notes.md", "Kept\n");
    write("docs/later.md", "Later\n");
    const commit = { message: "docs: keep notes; $(touch x)", paths: ["docs/notes.md"] };
    expect((await change("POST", "/commit", commit)).status).toBe(200);
    expect(git("log", "-1", "--format=%s")).toBe(commit.message);
    expect(git("status", "--porcelain")).toBe("?? docs/later.md");
    expect(store.topic(topic.id).headSha).toBe(git("rev-parse", "HEAD"));
    expect((await change("POST", "/push")).status).toBe(200);
    expect(git("ls-remote", "origin")).toBe(`${git("rev-parse", "HEAD")}\trefs/heads/feature`);
  });

  test("refuses every change while the worktree is on another branch, and reads its own", async () => {
    const { change, read, write, git, store, topic } = await reviewed();
    const origin = temporaryFolder();
    git("init", "--quiet", "--bare", origin);
    git("remote", "add", "origin", origin);
    git("switch", "--quiet", "main");
    write("docs/notes.md", "Somebody else's work\n");
    const notes = { path: "docs/notes.md", content: "x", hash: "x" };
    for (const [method, path, body] of [
      ["POST", "/pull", {}],
      ["POST", "/push", {}],
      ["POST", "/commit", { message: "Not here" }],
      ["POST", "/discard", { paths: [notes.path] }],
      ["PUT", "/file", notes],
      ["POST", "/changes/groups", {}],
    ] as const) {
      const refused = await change(method, path, body);
      expect(refused.status, path).toBe(409);
      expect(await refused.json(), path).toEqual({
        error: "wrong_branch",
        detail: "main != feature",
      });
    }
    expect(git("status", "--porcelain")).toBe("M docs/notes.md");
    expect(git("ls-remote", "origin")).toBe("");
    const { files } = changesSchema.parse(await read("/changes"));
    expect(files.map(({ path }) => path)).toEqual(["src/retry.ts"]);
    expect(store.topic(topic.id)).toMatchObject({
      branch: "feature",
      checkedOutBranch: "main",
      headSha: topic.headSha,
    });
    git("switch", "--quiet", "--merge", "feature");
    expect((await change("POST", "/commit", { message: "Notes" })).status).toBe(200);
    expect(store.topic(topic.id).checkedOutBranch).toBe("feature");
  });

  test("pulls only when Git can fast-forward", async () => {
    const { change, git, commit } = await reviewed();
    const origin = temporaryFolder();
    git("init", "--quiet", "--bare", origin);
    git("remote", "add", "origin", origin);
    const theirs = commit("Theirs", { "theirs.md": "1\n" });
    git("push", "--quiet", "--set-upstream", "origin", "feature");
    git("reset", "--quiet", "--hard", "HEAD~1");
    expect(await (await change("POST", "/pull")).json()).toEqual({ headSha: theirs });
    git("reset", "--quiet", "--hard", "HEAD~1");
    const mine = commit("Mine", { "mine.md": "1\n" });
    expect((await change("POST", "/pull")).status).toBe(409);
    expect(git("rev-parse", "HEAD")).toBe(mine);
  });

  test("discards only the named files, and Git can still give them back", async () => {
    const { change, write, git } = await reviewed();
    write("src/retry.ts", "broken\n");
    write("docs/draft.md", "a draft\n");
    write("docs/notes.md", "kept\n");
    const answered = await change("POST", "/discard", { paths: ["src/retry.ts", "docs/draft.md"] });
    const { discarded } = discardedSchema.parse(await answered.json());
    expect(git("status", "--porcelain")).toBe("M docs/notes.md");
    expect(discarded.map(({ blob }) => git("cat-file", "-p", blob ?? ""))).toEqual([
      "broken",
      "a draft",
    ]);
  });
});

import type { Commit, CommitDetail } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { diffOptions, joinChanges, patchLimit } from "./changes.ts";
import { commitOf, git } from "./git.ts";

const format = "--format=%H%x00%an%x00%aI%x00%s%x00%b%x00%x1e";

function parseCommits(output: string): Commit[] {
  return output
    .split("\0\u001E")
    .map((entry) => entry.replace(/^\n/, ""))
    .filter(Boolean)
    .map((entry) => {
      const [sha = "", author = "", authoredAt = "", subject = "", body = ""] = entry.split("\0");
      return { sha, author, authoredAt, subject, body: body.trim() };
    });
}

export async function commitLog(
  root: string,
  range: string,
  { limit, skip = 0, words = [] }: { limit: number; skip?: number; words?: readonly string[] },
) {
  const found = parseCommits(
    await git(root, [
      "log",
      format,
      `--max-count=${limit + 1}`,
      `--skip=${skip}`,
      "--regexp-ignore-case",
      "--fixed-strings",
      ...words.map((word) => `--grep=${word}`),
      "--end-of-options",
      range,
      "--",
    ]),
  );
  return { commits: found.slice(0, limit), hasMore: found.length > limit };
}

export async function commitNamed(root: string, sha: string): Promise<Commit | undefined> {
  const commit = await commitOf(root, sha);
  if (commit === undefined) return undefined;
  return (await commitLog(root, commit, { limit: 1 })).commits[0];
}

export async function commitDetail(root: string, sha: string): Promise<CommitDetail> {
  const commit = await commitNamed(root, sha);
  if (!commit) throw new DaemonError("not_found");
  const show = (...options: string[]) =>
    git(root, [
      "show",
      "--format=",
      "--diff-merges=first-parent",
      ...diffOptions,
      ...options,
      commit.sha,
      "--",
    ]);
  const [statuses, counts, patch] = await Promise.all([
    show("--name-status", "-z"),
    show("--numstat", "-z"),
    show("--patch"),
  ]);
  const tooLarge = patch.length > patchLimit;
  return { commit, files: joinChanges(statuses, counts), patch: tooLarge ? "" : patch, tooLarge };
}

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
  limit: number,
  { words = [], paths = [] }: { words?: readonly string[]; paths?: readonly string[] } = {},
) {
  const saying = words.map((word) => `--grep=${word}`);
  const matching = ["--regexp-ignore-case", "--fixed-strings", ...saying];
  const options = [format, `--max-count=${limit}`, ...matching, "--end-of-options", range, "--"];
  return parseCommits(await git(root, ["log", ...options, ...paths]));
}

export async function commitNamed(root: string, sha: string) {
  const found = await commitOf(root, sha);
  const [commit] = found === undefined ? [] : await commitLog(root, found, 1);
  if (!commit) throw new DaemonError("not_found");
  return commit;
}

export async function commitDetail(root: string, sha: string): Promise<CommitDetail> {
  const commit = await commitNamed(root, sha);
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

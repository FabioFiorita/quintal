import type { Topic } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { commitOf, git, networkTimeout } from "./git.ts";
import { mergeBase } from "./workspace.ts";

const askTimeout = 15_000;

async function onOrigin(root: string, branch: string) {
  try {
    const ref = `refs/heads/${branch}`;
    const listed = await git(root, ["ls-remote", "origin", ref], { timeout: askTimeout });
    return listed.split("\t")[0] || undefined;
  } catch (error) {
    if (error instanceof DaemonError) return undefined;
    throw error;
  }
}

export async function waitsOnOrigin(
  root: string,
  { branch, headSha }: Pick<Topic, "branch" | "headSha">,
) {
  const theirs = branch === null ? undefined : await onOrigin(root, branch);
  if (theirs === undefined || theirs === headSha) return false;
  if ((await commitOf(root, theirs)) === undefined) return true;
  return (await mergeBase(root, theirs, headSha)) === headSha;
}

export async function pull(root: string, branch: string | null) {
  if (branch === null) throw new DaemonError("git_failed", "No branch is checked out to pull.");
  await git(root, ["pull", "--ff-only", "origin", `refs/heads/${branch}`], {
    timeout: networkTimeout,
  });
}

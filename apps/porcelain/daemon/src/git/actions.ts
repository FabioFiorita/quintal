import { rm } from "node:fs/promises";
import type { Discarded } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { changedFiles } from "./changes.ts";
import { git, networkTimeout } from "./git.ts";
import { checkedPath, pathInside } from "./paths.ts";
import { branchAt } from "./workspace.ts";

export async function pull(root: string) {
  await git(root, ["pull", "--ff-only"], { timeout: networkTimeout });
}

export async function commit(root: string, message: string, paths: readonly string[] = []) {
  const chosen = paths.length > 0 ? ["--", ...paths.map(checkedPath)] : [];
  await git(root, ["add", "--all", ...chosen]);
  await git(root, ["commit", `--message=${message}`, ...chosen], { timeout: networkTimeout });
}

export async function push(root: string) {
  const branch = await branchAt(root);
  if (branch === null) throw new DaemonError("git_failed", "No branch is checked out to push.");
  const ref = `refs/heads/${branch}`;
  await git(root, ["push", "--set-upstream", "origin", `${ref}:${ref}`], {
    timeout: networkTimeout,
  });
}

export async function discard(
  root: string,
  headSha: string,
  paths: readonly string[],
): Promise<Discarded["discarded"]> {
  const workspace = { root, commit: null };
  const changed = new Map(
    (await changedFiles({ workspace, baseSha: headSha, headSha })).map((file) => [file.path, file]),
  );
  const chosen = await Promise.all(
    paths.map(async (path) => {
      const file = changed.get(path);
      if (!file) throw new DaemonError("not_found", path);
      const place = file.status === "deleted" ? null : await pathInside(root, path);
      return { file, place };
    }),
  );
  const discarded: Discarded["discarded"] = [];
  for (const { file, place } of chosen) {
    const { path, oldPath, status } = file;
    const blob = place && (await git(root, ["hash-object", "-w", "--", path])).trim();
    if (status === "added" || status === "renamed") {
      await git(root, ["rm", "--cached", "--force", "--quiet", "--", path]);
    }
    if (place && status !== "modified") await rm(place);
    const restored = status === "renamed" ? oldPath : path;
    if (restored !== null && status !== "added" && status !== "untracked") {
      await git(root, ["restore", `--source=${headSha}`, "--staged", "--worktree", "--", restored]);
    }
    discarded.push({ path, blob });
  }
  return discarded;
}

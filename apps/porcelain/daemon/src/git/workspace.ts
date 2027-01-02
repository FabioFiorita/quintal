import { realpath, stat } from "node:fs/promises";
import { join } from "node:path";
import { onAnotherBranch, type Project, type Topic } from "@porcelain/contracts";
import { DaemonError } from "../errors.ts";
import { commitOf, commitsOf, git } from "./git.ts";
import { isAbsent } from "./paths.ts";

export interface Workspace {
  root: string;
  commit: string | null;
}

async function locate(path: string) {
  const [root = "", commonDir = ""] = (
    await git(path, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"])
  )
    .trim()
    .split("\n");
  return { root, commonDir: await realpath(commonDir) };
}

export async function repositoryAt(path: string) {
  try {
    return await locate(await realpath(path));
  } catch (error) {
    if (error instanceof DaemonError || isAbsent(error)) {
      throw new DaemonError("not_a_repository", path);
    }
    throw error;
  }
}

async function branchAt(root: string) {
  return (await git(root, ["branch", "--show-current"])).trim() || null;
}

export async function defaultBranchOf(root: string) {
  const remote = await commitOf(root, "refs/remotes/origin/HEAD");
  if (remote === undefined) {
    const hasMain = (await commitOf(root, "refs/heads/main")) !== undefined;
    return hasMain ? "main" : ((await branchAt(root)) ?? "main");
  }
  const name = await git(root, ["rev-parse", "--abbrev-ref", "refs/remotes/origin/HEAD"]);
  return name.trim();
}

export async function worktreesOf(root: string): Promise<ReadonlyMap<string, string>> {
  const listed = (await git(root, ["worktree", "list", "--porcelain", "-z"])).split("\0\0");
  return new Map(
    listed.flatMap((entry) => {
      const [first = "", ...lines] = entry.split("\0");
      const branch = lines.find((line) => line.startsWith("branch refs/heads/"));
      return branch
        ? [[branch.slice("branch refs/heads/".length), first.replace(/^worktree /, "")] as const]
        : [];
    }),
  );
}

export async function findWorkspace(
  project: Project,
  { worktreePath, branch }: { worktreePath?: string; branch?: string },
) {
  if (worktreePath !== undefined) {
    const [repository, worktree] = await Promise.all([
      repositoryAt(project.repoPath),
      repositoryAt(worktreePath),
    ]);
    if (repository.commonDir !== worktree.commonDir) {
      throw new DaemonError("not_a_repository", `${worktreePath} belongs to another repository.`);
    }
    return { worktreePath: worktree.root, branch: await branchAt(worktree.root) };
  }
  const { root } = await repositoryAt(project.repoPath);
  if (branch === undefined) return { worktreePath: root, branch: await branchAt(root) };
  return { worktreePath: (await worktreesOf(root)).get(branch) ?? null, branch };
}

export async function resolveRef(root: string, ref: string, otherwise?: string) {
  const [own, onOrigin] = await commitsOf(root, [ref, `refs/remotes/origin/${ref}`]);
  const commit = own ?? onOrigin ?? otherwise;
  if (commit === undefined) throw new DaemonError("missing_ref", ref);
  return commit;
}

async function isWorktree(path: string) {
  try {
    await stat(join(path, ".git"));
    return true;
  } catch (error) {
    if (isAbsent(error)) return false;
    throw error;
  }
}

type Checkout = Pick<Topic, "worktreePath" | "branch">;

export async function standingOf(
  project: Project,
  { worktreePath, branch }: Checkout,
  lastHead?: string,
): Promise<Pick<Topic, "worktreePath" | "checkedOutBranch" | "headSha">> {
  if (worktreePath === null || !(await isWorktree(worktreePath))) {
    const headSha =
      branch === null && lastHead !== undefined
        ? lastHead
        : await resolveRef(project.repoPath, branch ?? "HEAD", lastHead);
    return { worktreePath: null, checkedOutBranch: null, headSha };
  }
  const [checkedOutBranch, [head, own]] = await Promise.all([
    branchAt(worktreePath),
    commitsOf(worktreePath, ["HEAD", ...(branch === null ? [] : [`refs/heads/${branch}`])]),
  ]);
  const last = checkedOutBranch === branch ? undefined : lastHead;
  const headSha = own ?? last ?? head;
  if (headSha === undefined) throw new DaemonError("missing_ref", "HEAD");
  return { worktreePath, checkedOutBranch, headSha };
}

export function workspaceOf(project: Project, topic: Topic): Workspace {
  if (topic.worktreePath === null) return { root: project.repoPath, commit: topic.headSha };
  return { root: topic.worktreePath, commit: onAnotherBranch(topic) ? topic.headSha : null };
}

export async function requireOwnBranch({ worktreePath, branch }: Checkout) {
  if (worktreePath === null) return;
  const current = await branchAt(worktreePath);
  if (current === branch) return;
  const named = (name: string | null) => name ?? "(no branch)";
  throw new DaemonError("wrong_branch", `${named(current)} != ${named(branch)}`);
}

export async function editableRoot(topic: Topic) {
  if (topic.worktreePath === null) throw new DaemonError("no_worktree");
  await requireOwnBranch(topic);
  return topic.worktreePath;
}

export async function mergeBase(root: string, base: string, headSha: string) {
  return (await git(root, ["merge-base", base, headSha])).trim();
}

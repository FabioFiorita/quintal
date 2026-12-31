import type { Project, Unreviewed, UnreviewedChange } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { git } from "../../git/git.ts";
import { worktreesOf } from "../../git/workspace.ts";
import type { PullRequest } from "./pull-requests.ts";

type Found = Omit<UnreviewedChange, "builders">;

function withoutReview<Change extends Pick<Found, "branch" | "prUrl">>(
  { store }: DaemonContext,
  { id }: Project,
  changes: readonly Change[],
) {
  const topics = store.topics().filter(({ projectId }) => projectId === id);
  return changes.filter(
    ({ branch, prUrl }) =>
      !topics.some((topic) =>
        topic.prUrl && prUrl ? topic.prUrl === prUrl : topic.branch === branch,
      ),
  );
}

const fromPullRequest = (
  { number, title, url, isDraft, headRefName, baseRefName, createdAt }: PullRequest,
  worktrees: ReadonlyMap<string, string>,
): Found => ({
  branch: headRefName,
  title: title.slice(0, 200),
  worktreePath: worktrees.get(headRefName) ?? null,
  prNumber: number,
  prUrl: url,
  baseRef: baseRefName,
  draft: isDraft,
  createdAt,
});

const recent = 14 * 24 * 60 * 60 * 1000;

async function lastCommitOf(
  { repoPath, defaultBranch }: Project,
  branch: string,
  worktreePath: string,
): Promise<Found[]> {
  const ahead = ["log", "-1", "--format=%cI%x00%s", `${defaultBranch}..refs/heads/${branch}`, "--"];
  const [at = "", subject = ""] = (await git(repoPath, ahead)).trim().split("\0");
  if (!at) return [];
  const createdAt = new Date(at).toISOString();
  const title = subject.slice(0, 200) || branch;
  const none = { prNumber: null, prUrl: null, baseRef: null, draft: false };
  return [{ branch, title, worktreePath, ...none, createdAt }];
}

export async function readyPullRequests(context: DaemonContext, project: Project) {
  const listed = (await context.listPullRequests(project.repoPath, "open")) ?? [];
  const since = Date.parse(project.asksSince ?? context.now());
  const ready = listed.filter(
    ({ isDraft, createdAt }) => !isDraft && Date.parse(createdAt) >= since,
  );
  const worktrees = await worktreesOf(project.repoPath);
  const waiting = ready.map((one) => fromPullRequest(one, worktrees));
  return withBuilders(context, project, worktrees, withoutReview(context, project, waiting));
}

async function withBuilders(
  { findBuilders }: DaemonContext,
  { repoPath, claudeAccount }: Project,
  worktrees: ReadonlyMap<string, string>,
  changes: readonly Found[],
): Promise<UnreviewedChange[]> {
  if (changes.length === 0) return [];
  const folders = [...new Set([repoPath, ...worktrees.values()])];
  const buildersOf = await findBuilders(folders, changes, claudeAccount);
  return changes.map((change) => ({ ...change, builders: buildersOf(change) }));
}

export async function unreviewedIn(context: DaemonContext, projectId: string): Promise<Unreviewed> {
  const project = context.store.project(projectId);
  const { repoPath, defaultBranch } = project;
  const [worktrees, opened, closed] = await Promise.all([
    worktreesOf(repoPath),
    context.listPullRequests(repoPath, "open"),
    context.listPullRequests(repoPath, "closed"),
  ]);
  const pullRequests = [...(opened ?? []), ...(closed ?? [])];
  const known = new Set([
    defaultBranch.replace(/^origin\//, ""),
    ...pullRequests.map(({ headRefName }) => headRefName),
  ]);
  const alone = await Promise.all(
    [...worktrees]
      .filter(([branch]) => !known.has(branch))
      .map(([branch, path]) => lastCommitOf(project, branch, path)),
  );
  const since = Date.parse(context.now()) - recent;
  const changes = [
    ...(opened ?? []).map((one) => fromPullRequest(one, worktrees)),
    ...alone.flat().filter(({ createdAt }) => Date.parse(createdAt) >= since),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    changes: await withBuilders(
      context,
      project,
      worktrees,
      withoutReview(context, project, changes),
    ),
    askedGitHub: opened !== undefined && closed !== undefined,
  };
}

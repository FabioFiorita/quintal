import type { Claim, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { commitOf, git, nulSeparated } from "../../git/git.ts";
import { standingOf } from "../../git/workspace.ts";
import { knownRange, saveRange, settleRange } from "./range.ts";

export const backToList = { archivedAt: null, broughtBack: false } as const;

const canGoStale = ({ status }: Claim) => status === "proven" || status === "doubt";

async function pathsMoved(root: string, from: string, to: string) {
  if ((await commitOf(root, from)) === undefined) return undefined;
  return new Set(
    nulSeparated(await git(root, ["diff", "--name-only", "--no-renames", "-z", from, to, "--"])),
  );
}

async function claimsOutrun(
  root: string,
  claims: readonly Claim[],
  headSha: string,
  lookedAt: (claim: Claim) => string | null | undefined,
) {
  const seen = Map.groupBy(claims, lookedAt);
  const outrun = await Promise.all(
    [...seen].map(async ([from, group]) => {
      if (!from || from === headSha) return [];
      const moved = await pathsMoved(root, from, headSha);
      return group.filter(
        ({ citations }) => !moved || citations.some(({ path }) => moved.has(path)),
      );
    }),
  );
  return outrun.flat();
}

const checkedAt = (claim: Claim) => (canGoStale(claim) ? claim.checkedHeadSha : undefined);

const approvedAt = ({ decision }: Claim) =>
  decision?.choice === "approve" && !decision.outdated ? decision.headSha : undefined;

export async function refreshHead(context: DaemonContext, topicId: string): Promise<Topic> {
  const { store } = context;
  const topic = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return topic;
  const project = store.project(topic.projectId);
  const claims = store.claims.list(topicId);
  const live = await standingOf(project, topic, topic.headSha);
  const range = await settleRange(context, project, topic, live.headSha);
  const standing = range?.merged
    ? { worktreePath: null, checkedOutBranch: null, headSha: range.headSha }
    : live;
  const outrun = (lookedAt: typeof checkedAt | typeof approvedAt) =>
    claimsOutrun(project.repoPath, claims, standing.headSha, lookedAt);
  const [stale, outdated] = await Promise.all([outrun(checkedAt), outrun(approvedAt)]);
  const known = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return known;
  if (
    !range?.merged &&
    known.worktreePath === standing.worktreePath &&
    known.headSha === standing.headSha &&
    known.checkedOutBranch === standing.checkedOutBranch &&
    stale.length === 0 &&
    outdated.length === 0
  ) {
    if (range) saveRange(context, topicId, range);
    return known;
  }
  return store.changeTopic(topicId, ({ headSha }) => {
    if (range) saveRange(context, topicId, range);
    for (const { id, checkedHeadSha } of stale) {
      const claim = store.claims.find(topicId, id);
      if (claim && canGoStale(claim) && claim.checkedHeadSha === checkedHeadSha) {
        store.claims.save(topicId, id, claim.sortOrder, { ...claim, status: "stale" });
      }
    }
    for (const { id, decision } of outdated) {
      const claim = store.claims.find(topicId, id);
      if (decision && claim?.decision?.decidedAt === decision.decidedAt) {
        const marked = { ...claim, decision: { ...claim.decision, outdated: true } };
        store.claims.save(topicId, id, claim.sortOrder, marked);
      }
    }
    if (range?.merged) return { ...standing, broughtBack: false };
    const hasNewCommits = range !== undefined && standing.headSha !== headSha;
    return hasNewCommits ? { ...standing, ...backToList } : standing;
  });
}

export async function lastKnownHead(context: DaemonContext, topicId: string) {
  try {
    return await refreshHead(context, topicId);
  } catch (error) {
    if (error instanceof DaemonError) return context.store.topic(topicId);
    throw error;
  }
}

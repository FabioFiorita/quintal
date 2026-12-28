import type { Claim, Project, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { commitOf, git, nulSeparated } from "../../git/git.ts";
import { headOf } from "../../git/workspace.ts";

const canGoStale = ({ status }: Claim) => status === "proven" || status === "doubt";

async function pathsMoved(root: string, from: string, to: string) {
  if ((await commitOf(root, from)) === undefined) return undefined;
  return new Set(
    nulSeparated(await git(root, ["diff", "--name-only", "--no-renames", "-z", from, to, "--"])),
  );
}

async function claimsOutrun(project: Project, claims: readonly Claim[], headSha: string) {
  const checkedElsewhere = Map.groupBy(
    claims.filter((claim) => canGoStale(claim) && claim.checkedHeadSha !== headSha),
    ({ checkedHeadSha }) => checkedHeadSha ?? headSha,
  );
  const outrun = await Promise.all(
    [...checkedElsewhere].map(async ([from, group]) => {
      const moved = await pathsMoved(project.repoPath, from, headSha);
      return group.filter(
        ({ citations }) => !moved || citations.some(({ path }) => moved.has(path)),
      );
    }),
  );
  return outrun.flat();
}

export async function refreshHead(context: DaemonContext, topicId: string): Promise<Topic> {
  const { store } = context;
  const topic = store.topic(topicId);
  const project = store.project(topic.projectId);
  const headSha = await headOf(project, topic);
  const outrun = await claimsOutrun(project, store.claims.list(topicId), headSha);
  if (store.topic(topicId).headSha === headSha && outrun.length === 0) return store.topic(topicId);
  return store.changeTopic(topicId, () => {
    for (const { id, checkedHeadSha } of outrun) {
      const claim = store.claims.find(topicId, id);
      if (claim && canGoStale(claim) && claim.checkedHeadSha === checkedHeadSha) {
        store.claims.save(topicId, id, claim.sortOrder, { ...claim, status: "stale" });
      }
    }
    return { headSha };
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

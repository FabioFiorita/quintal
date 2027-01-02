import type { Project, ReviewedRange, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { rangeOf } from "../../git/changes.ts";
import { commitOf } from "../../git/git.ts";
import { endsBeforeMerge, holdCommit, type Targets } from "../../git/landed.ts";
import { mergeBase, workspaceOf } from "../../git/workspace.ts";

export const knownRange = ({ store }: Pick<DaemonContext, "store">, topicId: string) =>
  store.ranges.list(topicId)[0];

export function saveRange({ store }: DaemonContext, topicId: string, range: ReviewedRange) {
  store.ranges.save(topicId, "range", 0, range);
}

export async function reopened(
  context: DaemonContext,
  { repoPath }: Project,
  { id, headSha: mergedSha }: Topic,
  base: string,
  headSha: string,
) {
  if (headSha === mergedSha) return false;
  const baseSha = await mergeBase(repoPath, base, headSha);
  if (baseSha === headSha) return false;
  await holdCommit(repoPath, id, headSha);
  saveRange(context, id, { baseSha, headSha, merged: false });
  return true;
}

export async function topicRange(context: DaemonContext, topic: Topic, settledBase?: string) {
  const workspace = workspaceOf(context.store.project(topic.projectId), topic);
  if (settledBase !== undefined) {
    return { workspace, baseSha: settledBase, headSha: topic.headSha };
  }
  return rangeOf(workspace, topic, knownRange(context, topic.id));
}

async function rangeNow(
  context: DaemonContext,
  { repoPath }: Project,
  { id, prNumber }: Topic,
  { base, every }: Targets,
  headSha: string,
): Promise<ReviewedRange | undefined> {
  const last = knownRange(context, id) ?? context.store.madeGroups.list(id)[0];
  const targets = { base: base ?? last?.baseSha, every };
  const now = await endsBeforeMerge(repoPath, headSha, targets, prNumber);
  if (now.landed) return { ...now.ends, merged: true };
  if (last && last.headSha !== headSha && (await commitOf(repoPath, last.headSha))) {
    const before = await endsBeforeMerge(repoPath, last.headSha, targets, prNumber);
    if (before.landed) return { ...before.ends, merged: true };
  }
  return now.ends.baseSha === headSha ? undefined : { ...now.ends, merged: false };
}

export async function settleRange(
  context: DaemonContext,
  project: Project,
  topic: Topic,
  targets: Targets,
  headSha: string,
) {
  try {
    const range = await rangeNow(context, project, topic, targets, headSha);
    if (range && range.headSha !== knownRange(context, topic.id)?.headSha) {
      await holdCommit(project.repoPath, topic.id, range.headSha);
    }
    return range;
  } catch (error) {
    if (error instanceof DaemonError) return undefined;
    throw error;
  }
}

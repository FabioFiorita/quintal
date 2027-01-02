import type { Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { targetsOf } from "../../git/landed.ts";
import { standingOf } from "../../git/workspace.ts";
import { inTurn } from "../../joined.ts";
import { knownRange, saveRange, settleRange } from "./range.ts";

export const backToList = { archivedAt: null, broughtBack: false } as const;

interface Settled {
  topic: Topic;
  baseSha?: string | undefined;
}

async function readHead(context: DaemonContext, topicId: string): Promise<Settled> {
  const { store } = context;
  const settled = (topic: Topic, range = knownRange(context, topicId)) => ({
    topic,
    baseSha: range?.headSha === topic.headSha ? range.baseSha : undefined,
  });
  const topic = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return settled(topic);
  const project = store.project(topic.projectId);
  const { defaultBranch, repoPath } = project;
  const [live, targets] = await Promise.all([
    standingOf(project, topic, topic.headSha),
    targetsOf(repoPath, { baseRef: topic.baseRef, defaultBranch }),
  ]);
  const range = await settleRange(context, project, topic, targets, live.headSha);
  const standing = range?.merged
    ? { worktreePath: null, checkedOutBranch: null, headSha: range.headSha }
    : live;
  const known = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return settled(known);
  if (
    !range?.merged &&
    known.worktreePath === standing.worktreePath &&
    known.headSha === standing.headSha &&
    known.checkedOutBranch === standing.checkedOutBranch
  ) {
    if (range) saveRange(context, topicId, range);
    return range ? settled(known, range) : { topic: known };
  }
  const changed = store.changeTopic(topicId, ({ headSha }) => {
    if (range) saveRange(context, topicId, range);
    if (range?.merged) return { ...standing, broughtBack: false };
    const hasNewCommits = range !== undefined && standing.headSha !== headSha;
    return hasNewCommits ? { ...standing, ...backToList } : standing;
  });
  return range ? settled(changed, range) : { topic: changed };
}

const settleHead = (context: DaemonContext, topicId: string) =>
  inTurn(context.store, `head ${topicId}`, () => readHead(context, topicId));

export async function refreshHead(context: DaemonContext, topicId: string) {
  return (await settleHead(context, topicId)).topic;
}

export async function lastSettledHead(context: DaemonContext, topicId: string): Promise<Settled> {
  try {
    return await settleHead(context, topicId);
  } catch (error) {
    if (error instanceof DaemonError) return { topic: context.store.topic(topicId) };
    throw error;
  }
}

export async function lastKnownHead(context: DaemonContext, topicId: string) {
  return (await lastSettledHead(context, topicId)).topic;
}

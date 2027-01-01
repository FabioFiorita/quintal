import type { Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { standingOf } from "../../git/workspace.ts";
import { knownRange, saveRange, settleRange } from "./range.ts";

export const backToList = { archivedAt: null, broughtBack: false } as const;

export async function refreshHead(context: DaemonContext, topicId: string): Promise<Topic> {
  const { store } = context;
  const topic = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return topic;
  const project = store.project(topic.projectId);
  const live = await standingOf(project, topic, topic.headSha);
  const range = await settleRange(context, project, topic, live.headSha);
  const standing = range?.merged
    ? { worktreePath: null, checkedOutBranch: null, headSha: range.headSha }
    : live;
  const known = store.topic(topicId);
  if (knownRange(context, topicId)?.merged) return known;
  if (
    !range?.merged &&
    known.worktreePath === standing.worktreePath &&
    known.headSha === standing.headSha &&
    known.checkedOutBranch === standing.checkedOutBranch
  ) {
    if (range) saveRange(context, topicId, range);
    return store.topic(topicId);
  }
  return store.changeTopic(topicId, ({ headSha }) => {
    if (range) saveRange(context, topicId, range);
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

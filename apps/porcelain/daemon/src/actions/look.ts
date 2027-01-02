import type { DaemonContext } from "../context.ts";
import { changedFiles, editedLines } from "../git/changes.ts";
import { requireOwnBranch } from "../git/workspace.ts";
import { joined, tracked } from "../joined.ts";
import { sixAtATime } from "../six-at-a-time.ts";
import { lastKnownHead } from "../features/heads/head.ts";
import { knownRange, topicRange } from "../features/heads/range.ts";
import { onlyOne } from "../features/repository/related.ts";
import { findSurprises, lookKey } from "../features/repository/surprises.ts";
import { askBuilder } from "./opinions.ts";

async function look(context: DaemonContext, topicId: string): Promise<void> {
  const { store } = context;
  const topic = await lastKnownHead(context, topicId);
  if (store.project(topic.projectId).checker === null) return;
  const range = await topicRange(context, topic);
  const { headSha } = range;
  const made = store.madeGroups.find(topicId, onlyOne);
  const isDone = topic.draft || knownRange(context, topicId)?.merged;
  if (!made || isDone || made.surprisesAt === headSha) return;
  await requireOwnBranch(topic);
  const files = await changedFiles(range);
  const lines = await editedLines(range);
  const { found, silentFolder } = await findSurprises(context, topic, range, files, lines);
  const surprises = found?.map(({ surprise }) => surprise);
  store.changeTopic(topicId, ({ updatedAt }) => {
    const known = store.madeGroups.find(topicId, onlyOne);
    if (known) {
      const answer = surprises ? { surprises, surprisesAt: headSha } : {};
      store.madeGroups.save(topicId, onlyOne, 0, { ...known, ...answer, silentFolder });
    }
    return { updatedAt };
  });
  if (!found) return;
  if (store.topic(topicId).headSha !== topic.headSha) await look(context, topicId);
  else await askBuilder(context, topic, found);
}

const lookOnce = (context: DaemonContext, topicId: string) =>
  joined(context.store, lookKey(topicId), () => look(context, topicId)).catch((error: unknown) =>
    console.error("Nobody looked for surprises", error),
  );

export const lookInBackground = (context: DaemonContext, topicId: string) =>
  void tracked(context.store, lookOnce(context, topicId));

export function lookAtProjectChanges(context: DaemonContext, projectId: string) {
  const waiting = context.store
    .topics()
    .filter((topic) => topic.projectId === projectId && topic.archivedAt === null);
  void tracked(
    context.store,
    sixAtATime(waiting, ({ id }) => lookOnce(context, id)),
  );
}

export async function followCommits(context: DaemonContext, topicId: string) {
  await lastKnownHead(context, topicId);
  lookInBackground(context, topicId);
}

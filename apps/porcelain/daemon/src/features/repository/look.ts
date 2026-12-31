import type { DaemonContext } from "../../context.ts";
import { changedFiles, editedLines } from "../../git/changes.ts";
import { requireOwnBranch } from "../../git/workspace.ts";
import { joined, runningNow } from "../../joined.ts";
import { lastKnownHead } from "../heads/head.ts";
import { knownRange, topicRange } from "../heads/range.ts";
import { findSurprises } from "./surprises.ts";

export const onlyOne = "groups";

const keyOf = (topicId: string) => `surprises ${topicId}`;

export const looksNow = ({ store }: DaemonContext, topicId: string) =>
  runningNow(store).includes(keyOf(topicId));

async function look(context: DaemonContext, topicId: string): Promise<void> {
  const { store } = context;
  const topic = await lastKnownHead(context, topicId);
  const range = await topicRange(context, topic);
  const { headSha } = range;
  const made = store.madeGroups.find(topicId, onlyOne);
  const isDone = topic.draft || knownRange(context, topicId)?.merged;
  if (!made || isDone || made.surprisesAt === headSha) return;
  await requireOwnBranch(topic);
  const files = await changedFiles(range);
  const lines = await editedLines(range);
  const { surprises, silentAccount } = await findSurprises(context, topic, range, files, lines);
  store.changeTopic(topicId, ({ updatedAt }) => {
    const known = store.madeGroups.find(topicId, onlyOne);
    if (known) {
      const answer = surprises ? { surprises, surprisesAt: headSha } : {};
      store.madeGroups.save(topicId, onlyOne, 0, { ...known, ...answer, silentAccount });
    }
    return { updatedAt };
  });
  if (surprises && store.topic(topicId).headSha !== topic.headSha) await look(context, topicId);
}

export const lookInBackground = (context: DaemonContext, topicId: string) =>
  void joined(context.store, keyOf(topicId), () => look(context, topicId)).catch((error: unknown) =>
    console.error("Nobody looked for surprises", error),
  );

export async function followCommits(context: DaemonContext, topicId: string) {
  await lastKnownHead(context, topicId);
  lookInBackground(context, topicId);
}

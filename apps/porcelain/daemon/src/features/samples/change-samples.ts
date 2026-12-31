import type { SamplesOfChange } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { changedFiles } from "../../git/changes.ts";
import { requireOwnBranch } from "../../git/workspace.ts";
import { joined, runningNow } from "../../joined.ts";
import { lastKnownHead } from "../heads/head.ts";
import { topicRange } from "../heads/range.ts";
import { changeAnswerSchema, promptForChange } from "./prompt.ts";
import { confirmedIn } from "./samples.ts";

const onlyOne = "samples";
const reading = (topicId: string) => `change samples ${topicId}`;

async function look(context: DaemonContext, topicId: string) {
  const { store, askChecker, now } = context;
  const topic = await lastKnownHead(context, topicId);
  await requireOwnBranch(topic);
  const range = await topicRange(context, topic);
  const code = (await changedFiles(range)).filter(
    ({ supportKind, status, binary }) => supportKind === null && status !== "deleted" && !binary,
  );
  const { checkedBy, value, problem, silentAccount } = await askChecker({
    root: range.workspace.root,
    prompt: promptForChange(topic, code),
    schema: changeAnswerSchema,
    account: store.project(topic.projectId).claudeAccount,
  });
  if (!value) return { problem, silentAccount };
  const paths = code.map(({ path }) => path);
  store.changeSamples.save(topicId, onlyOne, 0, {
    headSha: topic.headSha,
    madeBy: checkedBy,
    lookedAt: now(),
    samples: await confirmedIn(range.workspace, paths, value.samples),
  });
  return { problem };
}

export async function lookAtChange(context: DaemonContext, topicId: string) {
  const { projectId } = context.store.topic(topicId);
  try {
    return await joined(context.store, reading(topicId), () => look(context, topicId));
  } finally {
    context.store.touchProject(projectId);
  }
}

export function samplesOfChange({ store }: DaemonContext, topicId: string): SamplesOfChange {
  return {
    look: store.changeSamples.find(store.topic(topicId).id, onlyOne) ?? null,
    reading: runningNow(store).includes(reading(topicId)),
  };
}

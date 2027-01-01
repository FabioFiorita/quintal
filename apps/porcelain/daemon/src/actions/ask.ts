import type { AskForReview, Delivery, Topic, UnreviewedChange } from "@porcelain/contracts";
import type { DaemonContext } from "../context.ts";
import { DaemonError } from "../errors.ts";
import { commitOf } from "../git/git.ts";
import { joined } from "../joined.ts";
import { createScheduler } from "../scheduler.ts";
import { handOver } from "../features/agents/send.ts";
import { lastKnownHead } from "../features/heads/head.ts";
import { saveTopic } from "../features/topics/topics.ts";
import { readyPullRequests, unreviewedIn } from "../features/asking/unreviewed.ts";

const askingFor = ({ command }: DaemonContext, { id, title, prUrl, branch }: Topic) =>
  `The person who reviews your work reads it in Porcelain, and asks you for the review of "${title}" (${prUrl ?? branch}). You built it, so you know what was agreed, what is routine and what needs their eyes.

Run this first. It says what a good review has and how to save it:
  ${command} guide --topic ${id}

How to organize it is up to you. This asks for no change to the code, and nothing about Porcelain belongs in the repository or the pull request.`;

const askingToUpdate = ({ command }: DaemonContext, { id, title }: Topic) =>
  `There are new commits since you wrote the review of "${title}" in Porcelain, and the person asks you to bring it up to date. Read what is there, change only what the new commits changed, and send all the steps again:
  ${command} groups show --topic ${id}
  ${command} guide --topic ${id}`;

export const askAgain = (context: DaemonContext, topicId: string): Promise<Delivery> =>
  joined(context.store, `ask ${topicId}`, async () => {
    const topic = await lastKnownHead(context, topicId);
    const isWritten = context.store.madeGroups.list(topicId).length > 0;
    const text = isWritten ? askingToUpdate(context, topic) : askingFor(context, topic);
    return handOver(context, topic, { copyText: text, asksAt: topic.headSha });
  });

const slugOf = ({ prNumber, branch }: UnreviewedChange) =>
  prNumber
    ? `pr-${prNumber}`
    : branch
        .replace(/[^a-z0-9._-]+/gi, "-")
        .replace(/^[^a-z0-9]+/i, "")
        .slice(0, 100) || "change";

async function baseOf(root: string, baseRef: string | null) {
  if (baseRef === null) return {};
  const remote = `origin/${baseRef}`;
  const isThere = await commitOf(root, `refs/remotes/${remote}`);
  return { baseRef: isThere === undefined ? baseRef : remote };
}

async function askAbout(
  context: DaemonContext,
  projectId: string,
  change: UnreviewedChange,
  threadId: string | undefined,
) {
  const { title, branch, prNumber, prUrl, builders } = change;
  const builder = builders.find(({ agent }) => agent.threadId === threadId);
  const { repoPath } = context.store.project(projectId);
  const topic = await saveTopic(context, {
    projectId,
    slug: slugOf(change),
    title,
    branch,
    ...(await baseOf(repoPath, change.baseRef)),
    ...(prNumber === null ? {} : { prNumber, prUrl, prTitle: title }),
    draft: true,
    agentTarget: threadId !== undefined && builder ? builder.agent : { kind: "copy" },
  });
  return askAgain(context, topic.id);
}

export const askForReview = (
  context: DaemonContext,
  projectId: string,
  { branch, threadId }: AskForReview,
) =>
  joined(context.store, `ask ${projectId} ${branch}`, async () => {
    const { changes } = await unreviewedIn(context, projectId);
    const change = changes.find((one) => one.branch === branch);
    if (!change) throw new DaemonError("not_found");
    return askAbout(context, projectId, change, threadId);
  });

export async function askByItself(context: DaemonContext) {
  for (const project of context.store.projects()) {
    if (project.asksSince === null) continue;
    for (const change of await readyPullRequests(context, project)) {
      const threadId = change.builders[0]?.agent.threadId;
      if (threadId === undefined) continue;
      await askAbout(context, project.id, change, threadId).catch((error: unknown) =>
        console.error("The review of a pull request wasn't started", error),
      );
    }
  }
}

const between = 2 * 60 * 1000;

export function keepAsking(context: DaemonContext) {
  const scheduler = createScheduler();
  async function askAll() {
    if (!context.account.current()) return void scheduler.later(between, askAll);
    await askByItself(context).catch((error: unknown) =>
      console.error("Nobody was asked for a review", error),
    );
    scheduler.later(between, askAll);
  }
  scheduler.later(between, askAll);
  return () => scheduler.stop();
}

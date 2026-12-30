import {
  asksPerson,
  commentWaitsToBeSent,
  reviewSet,
  stillStands,
  waitsToBeSent,
  type ReviewSettings,
  type Topic,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { releaseCommit } from "../../git/landed.ts";
import { createScheduler } from "../../scheduler.ts";
import { standingComments } from "../comments/comments.ts";
import { changesOf } from "../repository/repository.ts";
import { lastKnownHead } from "../heads/head.ts";
import { knownRange } from "../heads/range.ts";

export const wasMerged = (context: Pick<DaemonContext, "store">, topicId: string) =>
  knownRange(context, topicId)?.merged === true;

export function setArchived(context: DaemonContext, topicId: string, archived: boolean): Topic {
  const { store, now } = context;
  return store.changeTopic(topicId, ({ archivedAt, updatedAt }) => ({
    archivedAt: archived ? (archivedAt ?? now()) : null,
    broughtBack: !archived,
    updatedAt,
  }));
}

function waitsForPerson(context: DaemonContext, topicId: string) {
  return (
    context.store.claims
      .list(topicId)
      .some(
        (claim) =>
          (claim.status === "doubt" && !stillStands(claim)) ||
          (waitsToBeSent(claim) && claim.decision.choice !== "approve"),
      ) ||
    standingComments(context, topicId).some(
      (comment) => comment.unseen === true || asksPerson(comment) || commentWaitsToBeSent(comment),
    )
  );
}

async function isHalfRead(context: DaemonContext, topicId: string) {
  const started = context.store.reviewed.list(topicId).some(({ scope }) => scope === "topic");
  if (!started) return false;
  const { files } = await changesOf(context, topicId, "topic");
  return reviewSet(files).left > 0;
}

const day = 24 * 60 * 60 * 1000;

const isOlder = (at: string, days: number | null, now: string) =>
  days !== null && Date.parse(now) - Date.parse(at) >= days * day;

export async function removeReview(context: DaemonContext, topicId: string) {
  const { store, heads } = context;
  const { repoPath } = store.project(store.topic(topicId).projectId);
  await heads.follow(topicId, null);
  store.removeTopic(topicId);
  await releaseCommit(repoPath, topicId).catch((error: unknown) =>
    console.error("Its commits stay in Git", error),
  );
}

export async function tidyReview(
  context: DaemonContext,
  topicId: string,
  { archiveAfterDays, deleteAfterDays }: ReviewSettings,
) {
  const { store, now } = context;
  const topic = await lastKnownHead(context, topicId);
  if (!wasMerged(context, topicId)) return;
  if (topic.archivedAt !== null) {
    if (isOlder(topic.archivedAt, deleteAfterDays, now())) await removeReview(context, topicId);
    return;
  }
  const isDone =
    !topic.broughtBack &&
    isOlder(topic.updatedAt, archiveAfterDays, now()) &&
    !waitsForPerson(context, topicId) &&
    !(await isHalfRead(context, topicId));
  if (isDone && store.topic(topicId).version === topic.version) {
    setArchived(context, topicId, true);
  }
}

const afterStart = 15 * 1000;
const between = 5 * 60 * 1000;

export function keepTidy(context: DaemonContext) {
  const { store, account } = context;
  const scheduler = createScheduler();
  async function tidyAll() {
    scheduler.later(between, tidyAll);
    const settings = await account.settings().catch(() => undefined);
    if (!settings) return;
    for (const { id } of store.topics()) {
      try {
        await tidyReview(context, id, settings);
      } catch (error) {
        console.error(`Couldn't tell whether ${id} belongs in the archive`, error);
      }
    }
  }
  scheduler.later(afterStart, tidyAll);
  return () => scheduler.stop();
}

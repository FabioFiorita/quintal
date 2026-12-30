import {
  asksPerson,
  commentWaitsToBeSent,
  reviewSet,
  stillStands,
  waitsToBeSent,
  type Topic,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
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
    broughtBack: !archived && wasMerged(context, topicId),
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

export async function archiveIfDone(context: DaemonContext, topicId: string) {
  const { store, events } = context;
  const stays = () => {
    const { archivedAt, broughtBack } = store.topic(topicId);
    return (
      archivedAt !== null ||
      broughtBack ||
      !wasMerged(context, topicId) ||
      events.isOpen(topicId) ||
      waitsForPerson(context, topicId)
    );
  };
  if (stays() || (await isHalfRead(context, topicId)) || stays()) return;
  setArchived(context, topicId, true);
}

const seconds = 1000;
const afterStart = 15 * seconds;
const afterLeaving = 5 * seconds;
const between = 5 * 60 * seconds;

export function keepArchiving(context: DaemonContext) {
  const scheduler = createScheduler();
  const archive = async (topicIds: readonly string[]) => {
    for (const topicId of topicIds) {
      try {
        await lastKnownHead(context, topicId);
        await archiveIfDone(context, topicId);
      } catch (error) {
        console.error(`Couldn't tell whether ${topicId} belongs in the archive`, error);
      }
    }
  };
  async function archiveAll() {
    await archive(context.store.topics().map(({ id }) => id));
    scheduler.later(between, archiveAll);
  }
  scheduler.later(afterStart, archiveAll);
  const unsubscribe = context.events.whenLeft((topicId) =>
    scheduler.later(afterLeaving, () => archive([topicId])),
  );
  return () => {
    unsubscribe();
    scheduler.stop();
  };
}

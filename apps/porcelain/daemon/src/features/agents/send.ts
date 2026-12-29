import { randomUUID } from "node:crypto";
import {
  commentWaitsForAgent,
  commentWaitsToBeSent,
  stillStands,
  waitsForPermission,
  waitsToBeSent,
  type Claim,
  type Delivery,
  type SendToAgent,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { workspaceOf } from "../../git/workspace.ts";
import { markReceived, markSent, standingComments } from "../comments/comments.ts";
import { refreshHead } from "../topics/head.ts";
import { reviewText, type Decided } from "./message.ts";

function chosenToSend(
  context: DaemonContext,
  topicId: string,
  { claimIds, commentIds }: Pick<SendToAgent, "claimIds" | "commentIds">,
) {
  const everything = claimIds === undefined && commentIds === undefined;
  const claims = context.store.claims.list(topicId);
  const deliveries = context.store.deliveries.list(topicId);
  const comments = standingComments(context, topicId)
    .filter(commentWaitsToBeSent)
    .filter((comment) => !waitsForPermission(comment, deliveries));
  return {
    claims: everything
      ? claims.filter(waitsToBeSent)
      : claims.filter(stillStands).filter(({ id }) => claimIds?.includes(id)),
    comments: everything ? comments : comments.filter(({ id }) => commentIds?.includes(id)),
  };
}

function markDecisions(
  { store }: DaemonContext,
  topicId: string,
  claims: readonly Decided[],
  mark: Partial<Decided["decision"]>,
) {
  for (const { id, decision } of claims) {
    const claim: Claim | undefined = store.claims.find(topicId, id);
    if (claim?.decision?.decidedAt !== decision.decidedAt) continue;
    const marked = { ...claim, decision: { ...claim.decision, ...mark } };
    store.claims.save(topicId, id, claim.sortOrder, marked);
  }
}

export async function sendToAgent(
  context: DaemonContext,
  topicId: string,
  { message, ...chosen }: SendToAgent,
): Promise<Delivery> {
  const { store, deliver, now } = context;
  const topic = await refreshHead(context, topicId);
  const { claims, comments } = chosenToSend(context, topicId, chosen);
  if (claims.length === 0 && comments.length === 0 && message.trim() === "") {
    throw new DaemonError("nothing_to_send");
  }
  const createdAt = now();
  const saved: Delivery = {
    id: randomUUID(),
    topicId,
    deliveredVia: topic.agentTarget.kind,
    status: "copy_only",
    copyText: reviewText(context, { topic, claims, comments, message }),
    createdAt,
    deliveredAt: null,
  };
  const position = Date.parse(createdAt);
  store.changeTopic(topicId, () => {
    store.deliveries.save(topicId, saved.id, position, saved);
    markDecisions(context, topicId, claims, { releasedAt: createdAt });
    markSent(context, topicId, comments, createdAt);
  });

  const { root } = workspaceOf(store.project(topic.projectId), topic);
  const delivered = await deliver(topic.agentTarget, saved.copyText, root);
  const sentAt = now();
  const { status } = delivered;
  const delivery = {
    ...saved,
    ...delivered,
    deliveredAt: status === "delivered" ? sentAt : null,
  };
  store.changeTopic(topicId, () => {
    store.deliveries.save(topicId, saved.id, position, delivery);
    if (status !== "delivered" && status !== "queued") return;
    markDecisions(context, topicId, claims, { sentToAgentAt: sentAt });
    markReceived(context, topicId, comments, sentAt);
  });
  return delivery;
}

export async function checkReview(context: DaemonContext, topicId: string) {
  const { store, now } = context;
  const topic = await refreshHead(context, topicId);
  const claims = store.claims
    .list(topicId)
    .filter(waitsToBeSent)
    .filter(({ decision }) => decision.releasedAt !== undefined);
  const comments = standingComments(context, topicId).filter(commentWaitsForAgent);
  if (claims.length === 0 && comments.length === 0) return "";
  const at = now();
  store.changeTopic(topicId, () => {
    markDecisions(context, topicId, claims, { sentToAgentAt: at });
    markReceived(context, topicId, comments, at);
  });
  return reviewText(context, { topic, claims, comments });
}

export function deliveriesOf({ store }: DaemonContext, topicId: string) {
  store.topic(topicId);
  return store.deliveries.list(topicId).toReversed();
}

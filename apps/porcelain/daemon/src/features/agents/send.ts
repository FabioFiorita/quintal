import { randomUUID } from "node:crypto";
import {
  commentWaitsForAgent,
  commentWaitsToBeSent,
  waitsForPermission,
  type Delivery,
  type SendToAgent,
  type Topic,
} from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { workspaceOf } from "../../git/workspace.ts";
import { markReceived, markSent, standingComments } from "../comments/comments.ts";
import { refreshHead } from "../heads/head.ts";
import { reviewText } from "./message.ts";

function chosenToSend(context: DaemonContext, topicId: string, { commentIds }: SendToAgent) {
  const deliveries = context.store.deliveries.list(topicId);
  const comments = standingComments(context, topicId)
    .filter(commentWaitsToBeSent)
    .filter((comment) => !waitsForPermission(comment, deliveries));
  return commentIds ? comments.filter(({ id }) => commentIds.includes(id)) : comments;
}

export async function handOver(
  { store, deliver, now }: DaemonContext,
  topic: Topic,
  message: Pick<Delivery, "copyText" | "asksAt">,
  mark: { released?: (at: string) => void; arrived?: (at: string) => void } = {},
): Promise<Delivery> {
  const createdAt = now();
  const saved: Delivery = {
    ...message,
    id: randomUUID(),
    topicId: topic.id,
    deliveredVia: topic.agentTarget.kind,
    status: "copy_only",
    createdAt,
    deliveredAt: null,
  };
  const position = Date.parse(createdAt);
  store.changeTopic(topic.id, () => {
    store.deliveries.save(topic.id, saved.id, position, saved);
    mark.released?.(createdAt);
  });
  const project = store.project(topic.projectId);
  const { root } = workspaceOf(project, topic);
  const delivered = await deliver(topic.agentTarget, saved.copyText, root, project);
  const { status } = delivered;
  const sentAt = now();
  const delivery = {
    ...saved,
    ...delivered,
    deliveredAt: status === "delivered" ? sentAt : null,
  };
  store.changeTopic(topic.id, () => {
    store.deliveries.save(topic.id, saved.id, position, delivery);
    if (status === "delivered" || status === "queued") mark.arrived?.(sentAt);
  });
  return delivery;
}

export async function sendToAgent(
  context: DaemonContext,
  topicId: string,
  chosen: SendToAgent = {},
): Promise<Delivery> {
  const topic = await refreshHead(context, topicId);
  const comments = chosenToSend(context, topicId, chosen);
  if (comments.length === 0) throw new DaemonError("nothing_to_send");
  const copyText = reviewText(context, { topic, comments });
  return handOver(
    context,
    topic,
    { copyText },
    {
      released: (at) => markSent(context, topicId, comments, at),
      arrived: (at) => markReceived(context, topicId, comments, at),
    },
  );
}

export async function checkReview(context: DaemonContext, topicId: string) {
  const { store, now } = context;
  const topic = await refreshHead(context, topicId);
  const comments = standingComments(context, topicId).filter(commentWaitsForAgent);
  if (comments.length === 0) return "";
  const at = now();
  store.changeTopic(topicId, () => markReceived(context, topicId, comments, at));
  return reviewText(context, { topic, comments });
}

export function deliveriesOf({ store }: DaemonContext, topicId: string) {
  store.topic(topicId);
  return store.deliveries.list(topicId).toReversed();
}

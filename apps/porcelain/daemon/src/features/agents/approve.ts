import { type Approve, type Comment, hasArrived, waitsForPermission } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { joined } from "../../joined.ts";
import { keepComment, standingComments } from "../comments/comments.ts";
import { refreshHead } from "../topics/head.ts";
import { shortSha } from "./message.ts";
import { sendToAgent } from "./send.ts";

async function deliverApproval(
  context: DaemonContext,
  topicId: string,
  headSha: string,
): Promise<Comment> {
  const topic = await refreshHead(context, topicId);
  if (topic.headSha !== headSha) throw new DaemonError("change_moved");
  const given = standingComments(context, topicId).find(({ approves }) => approves === headSha);
  const deliveries = context.store.deliveries.list(topicId);
  if (given && (hasArrived(given) || waitsForPermission(given, deliveries))) return given;
  const approval =
    given ??
    keepComment(context, topic, {
      target: { on: "topic" },
      body: `Approved at ${shortSha(headSha)}.`,
      approves: headSha,
    });
  await sendToAgent(context, topicId, { message: "" });
  return context.store.comments.find(topicId, approval.id) ?? approval;
}

export const approveChange = (context: DaemonContext, topicId: string, { headSha }: Approve) =>
  joined(context.store, `approve ${topicId} ${headSha}`, () =>
    deliverApproval(context, topicId, headSha),
  );

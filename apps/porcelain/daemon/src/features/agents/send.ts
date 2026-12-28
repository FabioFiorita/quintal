import { randomUUID } from "node:crypto";
import type { Claim, Delivery, SendToAgent, Topic } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { workspaceOf } from "../../git/workspace.ts";

const wordFor = { approve: "Approved", reject: "Rejected", comment: "Comment" } as const;

type Decided = Claim & { decision: NonNullable<Claim["decision"]> };

const isDecided = (claim: Claim): claim is Decided => claim.decision !== undefined;

function linesFor({ id, title, decision, citations }: Decided) {
  const cited = citations.map(({ path, startLine, endLine }) => `${path}:${startLine}-${endLine}`);
  return [
    `- ${wordFor[decision.choice]}: ${title} (${id})`,
    ...(decision.note ? [`  ${decision.note.replaceAll("\n", "\n  ")}`] : []),
    ...(cited.length > 0 ? [`  At ${cited.join(", ")}`] : []),
  ].join("\n");
}

function textFor(topic: Topic, claims: readonly Decided[], message: string) {
  return [
    `Review of "${topic.title}" at ${topic.headSha.slice(0, 12)}`,
    message.trim(),
    claims.map(linesFor).join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function claimsToSend(claims: readonly Claim[], chosen: readonly string[] | undefined) {
  const decided = claims.filter(isDecided);
  if (!chosen) return decided.filter(({ decision }) => decision.sentToAgentAt === undefined);
  return decided.filter(({ id }) => chosen.includes(id));
}

export async function sendToAgent(
  context: DaemonContext,
  topicId: string,
  { claimIds, message }: SendToAgent,
): Promise<Delivery> {
  const { store, deliver, now } = context;
  const topic = store.topic(topicId);
  const claims = claimsToSend(store.claims.list(topicId), claimIds);
  if (claims.length === 0 && message.trim() === "") throw new DaemonError("nothing_to_send");
  const createdAt = now();
  const saved: Delivery = {
    id: randomUUID(),
    topicId,
    deliveredVia: topic.agentTarget.kind,
    status: "copy_only",
    copyText: textFor(topic, claims, message),
    createdAt,
    deliveredAt: null,
  };
  const position = Date.parse(createdAt);
  store.changeTopic(topicId, () => store.deliveries.save(topicId, saved.id, position, saved));

  const { root } = workspaceOf(store.project(topic.projectId), topic);
  const status = await deliver(topic.agentTarget, saved.copyText, root);
  const sentAt = now();
  const delivery = { ...saved, status, deliveredAt: status === "delivered" ? sentAt : null };
  store.changeTopic(topicId, () => {
    store.deliveries.save(topicId, saved.id, position, delivery);
    if (status !== "delivered" && status !== "queued") return;
    for (const { id, decision } of claims) {
      const claim = store.claims.find(topicId, id);
      if (claim?.decision?.decidedAt !== decision.decidedAt) continue;
      const sent = { ...claim, decision: { ...decision, sentToAgentAt: sentAt } };
      store.claims.save(topicId, id, claim.sortOrder, sent);
    }
  });
  return delivery;
}

export function deliveriesOf({ store }: DaemonContext, topicId: string) {
  store.topic(topicId);
  return store.deliveries.list(topicId).toReversed();
}

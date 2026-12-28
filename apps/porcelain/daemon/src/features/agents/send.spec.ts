import type { AgentTarget, Delivery } from "@porcelain/contracts";
import { deliverySchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";

async function decided(answer: () => Promise<Delivery["status"]>) {
  const sent: { target: AgentTarget; text: string; savedFirst: boolean }[] = [];
  const daemon = testDaemon({
    deliver: async (target, text) => {
      const savedFirst = daemon.store.deliveries.list(topic.id).length === sent.length + 1;
      sent.push({ target, text, savedFirst });
      return answer();
    },
  });
  const topic = await daemon.review(testRepository().root);
  const { id, projectId, slug } = topic;
  const agentTarget = { kind: "t3", threadId: "thread-1" };
  await daemon.call("POST", "/topics", { projectId, slug, agentTarget });
  await daemon.call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  const decision = { choice: "reject", note: "Keep 5." };
  await daemon.call("PUT", `/topics/${id}/claims/limit/decision`, decision);
  const send = () => daemon.call("POST", `/topics/${id}/send`, {});
  return { ...daemon, id, sent, send };
}

test("decisions are saved, reach the topic's thread once and always come back as text", async () => {
  const { sent, send, store, id } = await decided(async () => "delivered");
  const delivery = deliverySchema.parse(await (await send()).json());
  expect(sent).toEqual([
    {
      target: { kind: "t3", threadId: "thread-1" },
      text: delivery.copyText,
      savedFirst: true,
    },
  ]);
  expect(delivery.copyText).toContain("Rejected: Retries stop at 3 (limit)\n  Keep 5.");
  expect(delivery.copyText).toContain("src/retry.ts:1-1");
  expect(store.claims.find(id, "limit")?.decision?.sentToAgentAt).toBe(delivery.deliveredAt);
  expect(await (await send()).json()).toEqual({ error: "nothing_to_send" });
});

test("a message the agent didn't take can be sent again", async () => {
  const { sent, send } = await decided(async () => "failed");
  expect(await (await send()).json()).toMatchObject({ status: "failed", deliveredAt: null });
  expect((await send()).status).toBe(200);
  expect(sent).toHaveLength(2);
});

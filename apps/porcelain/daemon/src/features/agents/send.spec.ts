import type { AgentTarget, Delivery } from "@porcelain/contracts";
import { commentSchema, deliverySchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";

async function commented(answer: Delivery["status"]) {
  const sent: { target: AgentTarget; text: string; savedFirst: boolean }[] = [];
  const daemon = testDaemon({
    deliver: async (target, text) => {
      const savedFirst = daemon.store.deliveries.list(topic.id).length === sent.length + 1;
      sent.push({ target, text, savedFirst });
      return { status: answer };
    },
  });
  const { root, commit } = testRepository();
  const topic = await daemon.review(root);
  const { id, projectId, slug } = topic;
  const agentTarget = { kind: "t3", threadId: "thread-1" };
  await daemon.call("POST", "/topics", { projectId, slug, agentTarget });
  const body = {
    target: { on: "lines", path: "src/retry.ts", startLine: 1, endLine: 1 },
    body: "Keep 5.",
  };
  const added = await daemon.call("POST", `/topics/${id}/comments`, body);
  const comment = commentSchema.parse(await added.json());
  const send = () => daemon.call("POST", `/topics/${id}/send`, {});
  return { ...daemon, commit, comment, id, sent, send };
}

test("a comment is saved, reaches the topic's thread once and always comes back as text", async () => {
  const { sent, send, store, id, comment } = await commented("delivered");
  const delivery = deliverySchema.parse(await (await send()).json());
  expect(sent).toEqual([
    {
      target: { kind: "t3", threadId: "thread-1" },
      text: delivery.copyText,
      savedFirst: true,
    },
  ]);
  expect(delivery.copyText).toContain(
    "on src/retry.ts:1-1\n  > export const limit = 3;\n  Keep 5.",
  );
  const [message] = store.comments.find(id, comment.id)?.messages ?? [];
  expect(message?.receivedAt).toBe(delivery.deliveredAt);
  expect(await (await send()).json()).toEqual({ error: "nothing_to_send" });
});

test("a message the agent didn't take can be sent again", async () => {
  const { sent, send } = await commented("failed");
  expect(await (await send()).json()).toMatchObject({ status: "failed", deliveredAt: null });
  expect((await send()).status).toBe(200);
  expect(sent).toHaveLength(2);
});

test("a comment still reaches the agent after the code moved on", async () => {
  const { send, commit } = await commented("delivered");
  commit("Longer wait", { "src/retry.ts": "export const limit = 3;\nexport const wait = 200;\n" });
  expect(deliverySchema.parse(await (await send()).json()).copyText).toContain("Keep 5.");
});

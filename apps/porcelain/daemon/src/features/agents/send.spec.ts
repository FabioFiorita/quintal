import type { AgentTarget, Decide, Delivery } from "@porcelain/contracts";
import { deliverySchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";

async function decided(
  answer: () => Promise<Delivery["status"]>,
  decision: Pick<Decide, "choice" | "note"> = { choice: "reject", note: "Keep 5." },
) {
  const sent: { target: AgentTarget; text: string; savedFirst: boolean }[] = [];
  const daemon = testDaemon({
    deliver: async (target, text) => {
      const savedFirst = daemon.store.deliveries.list(topic.id).length === sent.length + 1;
      sent.push({ target, text, savedFirst });
      return { status: await answer() };
    },
  });
  const { root, commit } = testRepository();
  const topic = await daemon.review(root);
  const { id, projectId, slug } = topic;
  const agentTarget = { kind: "t3", threadId: "thread-1" };
  await daemon.call("POST", "/topics", { projectId, slug, agentTarget });
  await daemon.call("POST", `/topics/${id}/claims`, { claims: [limitClaim] });
  const decide = () => {
    const { headSha } = daemon.store.topic(id);
    return daemon.call("PUT", `/topics/${id}/claims/limit/decision`, { ...decision, headSha });
  };
  await decide();
  const send = (body = {}) => daemon.call("POST", `/topics/${id}/send`, body);
  return { ...daemon, commit, id, sent, decide, send };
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

const longerWait = { "src/retry.ts": "export const limit = 3;\nexport const wait = 200;\n" };

test("an approval of code that changed since is never sent until it's given again", async () => {
  const approve = { choice: "approve", note: "" } as const;
  const { sent, send, decide, commit, store, id } = await decided(async () => "delivered", approve);
  commit("Notes", { "docs/notes.md": "More\n" });
  commit("Longer wait", longerWait);
  for (const body of [{}, { claimIds: ["limit"] }]) {
    expect(await (await send(body)).json()).toEqual({ error: "nothing_to_send" });
  }
  expect(store.claims.find(id, "limit")?.decision?.outdated).toBe(true);
  expect((await send({ message: "One question first." })).status).toBe(200);
  expect(sent[0]?.text).not.toContain("Approved");
  await decide();
  expect(deliverySchema.parse(await (await send()).json()).copyText).toContain("Approved");
});

test("an approval given on an older page doesn't cover the commit that came in between", async () => {
  const { call, commit, store, id, send } = await decided(async () => "delivered");
  const { headSha } = store.topic(id);
  commit("Longer wait", longerWait);
  await call("GET", `/topics/${id}`);
  await call("PUT", `/topics/${id}/claims/limit/decision`, { choice: "approve", headSha });
  expect(await (await send()).json()).toEqual({ error: "nothing_to_send" });
});

test("a rejection still reaches the agent after the code moved on", async () => {
  const { send, commit } = await decided(async () => "delivered");
  commit("Longer wait", longerWait);
  expect(deliverySchema.parse(await (await send()).json()).copyText).toContain("Rejected");
});

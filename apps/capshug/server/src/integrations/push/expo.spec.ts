import { expect, test } from "vitest";
import { expoPush } from "./expo.ts";
import type { PushData } from "@capshug/contracts";
import type { PushMessage } from "./messages.ts";
import { fakeExpoApi, testPushSender } from "./testing.ts";

testPushSender("Expo push against a fake Expo API", () => {
  const api = fakeExpoApi();
  return api.setup(expoPush({ request: api.request }));
});

const doseId = "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a";
const data: PushData = {
  kind: "doses_due",
  dueAt: "2026-12-04T11:00:00.000Z",
  doses: [{ id: doseId, version: 1 }],
};

test("a critical reminder carries Apple's critical sound and interruption level", async () => {
  const api = fakeExpoApi();
  const message = {
    kind: "alert",
    token: "ExponentPushToken[a]",
    title: "Time to take Insulina",
    body: null,
    level: "critical",
    category: "dose",
    data,
  } satisfies PushMessage;
  await expoPush({ request: api.request }).send([message, { ...message, level: "time-sensitive" }]);
  expect(api.state.requests).toEqual([
    [
      {
        to: "ExponentPushToken[a]",
        title: "Time to take Insulina",
        data,
        priority: "high",
        interruptionLevel: "critical",
        sound: { critical: true, name: "default", volume: 1 },
        categoryId: "dose",
      },
      {
        to: "ExponentPushToken[a]",
        title: "Time to take Insulina",
        data,
        priority: "high",
        interruptionLevel: "time-sensitive",
        sound: "default",
        categoryId: "dose",
      },
    ],
  ]);
});

test.each([
  [" secret ", "Bearer secret"],
  ["  ", null],
  [undefined, null],
])(
  "authenticates sends and receipts only with a configured token (%s)",
  async (accessToken, expected) => {
    const api = fakeExpoApi();
    const headers: (string | null)[] = [];
    const push = expoPush({
      accessToken,
      request: (url, init) => {
        headers.push(new Headers(init?.headers).get("authorization"));
        return api.request(url, init);
      },
    });
    await push.send([
      {
        kind: "silent",
        token: "ExponentPushToken[a]",
        data: { kind: "doses_resolved", doseIds: [doseId] },
      },
    ]);
    await push.receipts(["ticket"]);
    expect(headers).toEqual([expected, expected]);
  },
);

test("a silent push wakes the app in the background with no alert", async () => {
  const api = fakeExpoApi();
  const resolved: PushData = { kind: "doses_resolved", doseIds: [doseId] };
  await expoPush({ request: api.request }).send([
    { kind: "silent", token: "ExponentPushToken[a]", data: resolved },
  ]);
  expect(api.state.requests).toEqual([
    [{ to: "ExponentPushToken[a]", data: resolved, contentAvailable: true, priority: "normal" }],
  ]);
});

test("sends at most 100 messages per request, keeping each outcome in order", async () => {
  const api = fakeExpoApi();
  api.state.rejected.add("ExponentPushToken[150]");
  const messages = Array.from({ length: 250 }, (_, index): PushMessage => ({
    kind: "silent",
    token: `ExponentPushToken[${index}]`,
    data: { kind: "doses_resolved", doseIds: [crypto.randomUUID()] },
  }));
  const outcomes = await expoPush({ request: api.request }).send(messages);
  expect(api.state.requests.map((batch) => batch.length)).toEqual([100, 100, 50]);
  expect(outcomes).toHaveLength(250);
  expect(outcomes.filter(({ status }) => status === "rejected")).toHaveLength(1);
  expect(outcomes[150]).toEqual({ status: "rejected" });
});

test("gives up on a push service that doesn't answer, so taking a dose never hangs", async () => {
  const hanging: typeof fetch = (input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
  const outcomes = await expoPush({ request: hanging, timeoutMs: 20 }).send([
    {
      kind: "silent",
      token: "ExponentPushToken[a]",
      data: { kind: "doses_resolved", doseIds: [crypto.randomUUID()] },
    },
  ]);
  expect(outcomes).toEqual([
    { status: "failed", problem: { code: "PushServiceUnreachable", provider: null } },
  ]);
});

test("reads at most 1000 receipts per request", async () => {
  const api = fakeExpoApi();
  const tickets = Array.from({ length: 2500 }, () => crypto.randomUUID());
  const receipts = await expoPush({ request: api.request }).receipts(tickets);
  expect(api.state.receiptRequests.map((batch) => batch.length)).toEqual([1000, 1000, 500]);
  expect(receipts.size).toBe(0);
});

import { expect, test } from "vitest";
import { expoPush, expoPushUrl } from "./expo.ts";
import type { PushData } from "@capshug/contracts";
import type { PushMessage } from "./messages.ts";
import { testPushSender } from "./testing.ts";

function expoApi() {
  const state = { down: false, rejected: new Set<string>(), requests: [] as unknown[][] };
  const delivered: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const incoming = new Request(input, init);
    if (incoming.url !== expoPushUrl || incoming.method !== "POST") {
      return Response.json({ errors: [{ code: "NOT_FOUND" }] }, { status: 404 });
    }
    if (state.down) {
      return Response.json({ errors: [{ code: "INTERNAL_SERVER_ERROR" }] }, { status: 503 });
    }
    const messages = (await incoming.json()) as { to: string }[];
    state.requests.push(messages);
    if (messages.length > 100) {
      return Response.json({ errors: [{ code: "PUSH_TOO_MANY_NOTIFICATIONS" }] }, { status: 400 });
    }
    return Response.json({
      data: messages.map(({ to }) => {
        if (state.rejected.has(to)) {
          return {
            status: "error",
            message: `"${to}" is not a registered push notification recipient`,
            details: { error: "DeviceNotRegistered" },
          };
        }
        delivered.push(to);
        return { status: "ok", id: crypto.randomUUID() };
      }),
    });
  };
  return { state, delivered, request };
}

testPushSender("Expo push against a fake Expo API", () => {
  const api = expoApi();
  return {
    push: expoPush(api.request),
    delivered: () => api.delivered,
    reject: (token) => api.state.rejected.add(token),
    breakDown: () => {
      api.state.down = true;
    },
  };
});

const doseId = "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a";
const data: PushData = {
  kind: "doses_due",
  dueAt: "2026-12-04T11:00:00.000Z",
  doses: [{ id: doseId, version: 1 }],
};

test("a critical reminder carries Apple's critical sound and interruption level", async () => {
  const api = expoApi();
  const message = {
    kind: "alert",
    token: "ExponentPushToken[a]",
    title: "Time to take Insulina",
    body: null,
    level: "critical",
    category: "dose",
    data,
  } satisfies PushMessage;
  await expoPush(api.request).send([message, { ...message, level: "time-sensitive" }]);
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

test("a silent push wakes the app in the background with no alert", async () => {
  const api = expoApi();
  const resolved: PushData = { kind: "doses_resolved", doseIds: [doseId] };
  await expoPush(api.request).send([
    { kind: "silent", token: "ExponentPushToken[a]", data: resolved },
  ]);
  expect(api.state.requests).toEqual([
    [{ to: "ExponentPushToken[a]", data: resolved, contentAvailable: true, priority: "normal" }],
  ]);
});

test("sends at most 100 messages per request, keeping each outcome in order", async () => {
  const api = expoApi();
  api.state.rejected.add("ExponentPushToken[150]");
  const messages = Array.from({ length: 250 }, (_, index): PushMessage => ({
    kind: "silent",
    token: `ExponentPushToken[${index}]`,
    data: { kind: "doses_resolved", doseIds: [crypto.randomUUID()] },
  }));
  const outcomes = await expoPush(api.request).send(messages);
  expect(api.state.requests.map((batch) => batch.length)).toEqual([100, 100, 50]);
  expect(outcomes).toHaveLength(250);
  expect(outcomes.filter((outcome) => outcome === "rejected")).toEqual(["rejected"]);
  expect(outcomes[150]).toBe("rejected");
});

test("gives up on a push service that doesn't answer, so taking a dose never hangs", async () => {
  const hanging: typeof fetch = (input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
  const outcomes = await expoPush(hanging, 20).send([
    {
      kind: "silent",
      token: "ExponentPushToken[a]",
      data: { kind: "doses_resolved", doseIds: [crypto.randomUUID()] },
    },
  ]);
  expect(outcomes).toEqual(["failed"]);
});

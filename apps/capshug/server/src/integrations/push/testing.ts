import { describe, expect, test } from "vitest";
import { expoPushUrl, expoReceiptsUrl } from "./expo.ts";
import type { PushMessage, PushSender } from "./messages.ts";

export interface PushSetup {
  push: PushSender;
  delivered: () => string[];
  reject: (token: string) => void;
  refuse: (token: string, code: string, provider?: string) => void;
  rejectLater: (token: string) => void;
  refuseLater: (token: string, code: string, provider?: string) => void;
  breakDown: () => void;
}

interface FakeResult {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: Record<string, unknown>;
}

function refusal(to: string, error: string, provider?: string): FakeResult {
  return {
    status: "error",
    message: `The push service refused "${to}" (reason: ${provider ?? error})`,
    details: {
      error,
      expoPushToken: to,
      ...(provider === undefined ? {} : { apns: { reason: provider, statusCode: 400 } }),
    },
  };
}

export function fakeExpoApi() {
  const state = {
    down: false,
    rejected: new Set<string>(),
    refused: new Map<string, { code: string; provider?: string }>(),
    later: new Map<string, { code: string; provider?: string }>(),
    requests: [] as unknown[][],
    receiptRequests: [] as string[][],
  };
  const delivered: string[] = [];
  const tickets = new Map<string, string>();
  const request: typeof fetch = async (input, init) => {
    const incoming = new Request(input, init);
    if (incoming.method !== "POST" || ![expoPushUrl, expoReceiptsUrl].includes(incoming.url)) {
      return Response.json({ errors: [{ code: "NOT_FOUND" }] }, { status: 404 });
    }
    if (state.down) {
      return Response.json({ errors: [{ code: "INTERNAL_SERVER_ERROR" }] }, { status: 503 });
    }
    if (incoming.url === expoReceiptsUrl) {
      const { ids } = (await incoming.json()) as { ids: string[] };
      state.receiptRequests.push(ids);
      if (ids.length > 1000) {
        return Response.json({ errors: [{ code: "PUSH_TOO_MANY_RECEIPTS" }] }, { status: 400 });
      }
      const data: Record<string, FakeResult> = {};
      for (const id of ids) {
        const to = tickets.get(id);
        if (to === undefined) continue;
        const later = state.later.get(to);
        data[id] = later === undefined ? { status: "ok" } : refusal(to, later.code, later.provider);
      }
      return Response.json({ data });
    }
    const messages = (await incoming.json()) as { to: string }[];
    state.requests.push(messages);
    if (messages.length > 100) {
      return Response.json({ errors: [{ code: "PUSH_TOO_MANY_NOTIFICATIONS" }] }, { status: 400 });
    }
    return Response.json({
      data: messages.map(({ to }): FakeResult => {
        if (state.rejected.has(to)) return refusal(to, "DeviceNotRegistered");
        const refused = state.refused.get(to);
        if (refused !== undefined) return refusal(to, refused.code, refused.provider);
        delivered.push(to);
        const id = crypto.randomUUID();
        tickets.set(id, to);
        return { status: "ok", id };
      }),
    });
  };
  return {
    state,
    delivered,
    request,
    setup: (push: PushSender): PushSetup => ({
      push,
      delivered: () => delivered,
      reject: (token) => state.rejected.add(token),
      refuse: (token, code, provider) => state.refused.set(token, { code, provider }),
      rejectLater: (token) => state.later.set(token, { code: "DeviceNotRegistered" }),
      refuseLater: (token, code, provider) => state.later.set(token, { code, provider }),
      breakDown: () => {
        state.down = true;
      },
    }),
  };
}

const token = (name: string) => `ExponentPushToken[${name}]`;

function alert(name: string): PushMessage {
  return {
    kind: "alert",
    token: token(name),
    title: "Time to take Losartana",
    body: null,
    level: "time-sensitive",
    category: "dose",
    data: {
      kind: "doses_due",
      dueAt: "2026-12-04T11:00:00.000Z",
      doses: [{ id: "6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a", version: 1 }],
    },
  };
}

function ticketsOf(outcomes: Awaited<ReturnType<PushSender["send"]>>) {
  return outcomes.flatMap((outcome) => (outcome.status === "sent" ? [outcome.ticket] : []));
}

export function testPushSender(name: string, setup: () => PushSetup | Promise<PushSetup>) {
  describe(name, () => {
    test("delivers each message and reports it sent with a ticket to read later", async () => {
      const { push, delivered } = await setup();
      const silent: PushMessage = {
        kind: "silent",
        token: token("b"),
        data: { kind: "doses_resolved", doseIds: ["6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a"] },
      };
      const outcomes = await push.send([alert("a"), silent]);
      expect(outcomes.map(({ status }) => status)).toEqual(["sent", "sent"]);
      expect(new Set(ticketsOf(outcomes)).size).toBe(2);
      expect(delivered()).toEqual([token("a"), token("b")]);
    });

    test("reports a token the push service no longer accepts as rejected, and delivers the rest", async () => {
      const { push, delivered, reject } = await setup();
      reject(token("gone"));
      const outcomes = await push.send([alert("gone"), alert("here")]);
      expect(outcomes.map(({ status }) => status)).toEqual(["rejected", "sent"]);
      expect(delivered()).toEqual([token("here")]);
    });

    test("reports any other refusal as failed with the service's code and nothing else", async () => {
      const { push, refuse } = await setup();
      refuse(token("big"), "MessageTooBig");
      refuse(token("odd"), token("odd"));
      expect(await push.send([alert("big"), alert("odd")])).toEqual([
        { status: "failed", problem: { code: "MessageTooBig", provider: null } },
        { status: "failed", problem: { code: "UnknownPushError", provider: null } },
      ]);
    });

    test("reports every message failed while the push service is down", async () => {
      const { push, delivered, breakDown } = await setup();
      breakDown();
      const failed = {
        status: "failed",
        problem: { code: "PushServiceUnreachable", provider: null },
      };
      expect(await push.send([alert("a"), alert("b")])).toEqual([failed, failed]);
      expect(delivered()).toEqual([]);
    });

    test("sends nothing for no messages", async () => {
      const { push, delivered } = await setup();
      expect(await push.send([])).toEqual([]);
      expect(delivered()).toEqual([]);
    });

    test("reads what happened to each sent message once the phone's platform answered", async () => {
      const { push, rejectLater, refuseLater } = await setup();
      rejectLater(token("gone"));
      refuseLater(token("apple"), "DeveloperError", "BadDeviceToken");
      const [here, gone, apple] = ticketsOf(
        await push.send([alert("here"), alert("gone"), alert("apple")]),
      );
      const receipts = await push.receipts([here ?? "", gone ?? "", apple ?? "", "unknown"]);
      expect(Object.fromEntries(receipts)).toEqual({
        [here ?? ""]: { status: "delivered" },
        [gone ?? ""]: { status: "rejected" },
        [apple ?? ""]: {
          status: "failed",
          problem: { code: "DeveloperError", provider: "BadDeviceToken" },
        },
      });
    });

    test("fails to read receipts while the push service is down", async () => {
      const { push, breakDown } = await setup();
      const tickets = ticketsOf(await push.send([alert("a")]));
      breakDown();
      await expect(push.receipts(tickets)).rejects.toMatchObject({
        name: "PushServiceUnreachable",
      });
    });
  });
}

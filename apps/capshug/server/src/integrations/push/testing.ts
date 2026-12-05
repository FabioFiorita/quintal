import { describe, expect, test } from "vitest";
import type { PushMessage, PushSender } from "./messages.ts";

export interface PushSetup {
  push: PushSender;
  delivered: () => string[];
  reject: (token: string) => void;
  breakDown: () => void;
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

export function testPushSender(name: string, setup: () => PushSetup | Promise<PushSetup>) {
  describe(name, () => {
    test("delivers each message and reports it sent", async () => {
      const { push, delivered } = await setup();
      const silent: PushMessage = {
        kind: "silent",
        token: token("b"),
        data: { kind: "doses_resolved", doseIds: ["6f1c8a4e-2a8b-4a57-9d0c-1f2e3d4c5b6a"] },
      };
      expect(await push.send([alert("a"), silent])).toEqual(["sent", "sent"]);
      expect(delivered()).toEqual([token("a"), token("b")]);
    });

    test("reports a token the push service no longer accepts as rejected, and delivers the rest", async () => {
      const { push, delivered, reject } = await setup();
      reject(token("gone"));
      expect(await push.send([alert("gone"), alert("here")])).toEqual(["rejected", "sent"]);
      expect(delivered()).toEqual([token("here")]);
    });

    test("reports every message failed while the push service is down", async () => {
      const { push, delivered, breakDown } = await setup();
      breakDown();
      expect(await push.send([alert("a"), alert("b")])).toEqual(["failed", "failed"]);
      expect(delivered()).toEqual([]);
    });

    test("sends nothing for no messages", async () => {
      const { push, delivered } = await setup();
      expect(await push.send([])).toEqual([]);
      expect(delivered()).toEqual([]);
    });
  });
}

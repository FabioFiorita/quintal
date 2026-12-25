import { appVersionHeader } from "@quintal/api/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { LocalRevenueCat } from "./local.ts";
import { subscriptionStore } from "./store.ts";

export { testTrialReminders } from "./trial-reminders.testing.ts";

interface Server {
  db: Parameters<typeof subscriptionStore>[0];
  store: LocalRevenueCat;
  blocked: { changes: boolean };
  fetchWith: (
    changes: {
      revenueCatWebhookSecret?: string;
      accountId?: () => Promise<string>;
    },
    path: string,
    init?: RequestInit,
  ) => Response | Promise<Response>;
  reset: () => Promise<void>;
  dispose: () => Promise<void>;
}

export function testSubscriptionRoutes(create: () => Promise<Server>) {
  describe("subscription routes", () => {
    let server: Server;
    beforeAll(async () => {
      server = await create();
    });
    afterAll(() => server.dispose());
    beforeEach(async () => {
      await server.reset();
      server.store.subscribeEveryone = false;
    });

    async function account(id: string) {
      await server.db
        .prepare(
          'INSERT INTO "user" (id, name, email, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
        )
        .bind(id, id, `${id}@example.com`)
        .run();
    }

    function post(
      event: unknown,
      authorization = "Bearer test-webhook-secret",
      changes: { revenueCatWebhookSecret?: string } = {},
    ) {
      return server.fetchWith(changes, "/api/webhooks/revenuecat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [appVersionHeader]: "1.0.0",
          ...(authorization && { authorization }),
        },
        body: typeof event === "string" ? event : JSON.stringify({ event }),
      });
    }

    test("authenticates before parsing, even for a test delivery from outside the app", async () => {
      const event = { type: "TEST", app_user_id: "ana" };
      await account("ana");
      for (const revenueCatWebhookSecret of [undefined, "  "]) {
        expect((await post(event, "wrong", { revenueCatWebhookSecret })).status).toBe(503);
      }
      for (const header of ["", "Bearer test-webhook-secreX"]) {
        expect((await post("{", header)).status).toBe(401);
      }
      expect((await post("{")).status).toBe(400);
      expect((await post({ type: "TRANSFER", aliases: [1] })).status).toBe(400);
      expect((await post(event, "test-webhook-secret")).status).toBe(200);
      expect(server.store.checks).toBe(0);
    });

    test("refreshes from RevenueCat even when the event is stale or a cached plan is still active", async () => {
      await account("ana");
      const store = subscriptionStore(server.db);
      server.store.subscribe("ana");
      const renewal = { type: "RENEWAL", original_app_user_id: "ana", app_user_id: null };
      expect((await post(renewal)).status).toBe(200);
      expect((await store.get("ana"))?.active).toBe(true);
      const expiration = { type: "EXPIRATION", aliases: ["ana"] };
      expect((await post(expiration)).status).toBe(200);
      expect((await store.get("ana"))?.active).toBe(true);
      server.store.end("ana");
      expect((await post(expiration)).status).toBe(200);
      expect((await store.get("ana"))?.active).toBe(false);
    });

    test("refreshes both sides of a transfer once, skipping anonymous, deleted and unknown accounts", async () => {
      for (const id of ["ana", "bia", "deleted", "$RCAnonymousID:123"]) await account(id);
      await server.db.prepare('DELETE FROM "user" WHERE id = ?').bind("deleted").run();
      server.store.subscribe("bia");
      expect(
        (
          await post({
            type: "TRANSFER",
            transferred_from: ["ana", "ana", "$RCAnonymousID:123"],
            transferred_to: ["bia", "", "deleted", "unknown"],
          })
        ).status,
      ).toBe(200);
      const store = subscriptionStore(server.db);
      expect((await store.get("ana"))?.active).toBe(false);
      expect((await store.get("bia"))?.active).toBe(true);
      expect(server.store.checks).toBe(2);
    });

    test("asking the store is for the signed-in person, and every time counts towards their limit", async () => {
      await account("ana");
      server.store.subscribe("ana");
      for (const path of ["/api/subscription", "/api/subscription/management"]) {
        const ask = async (changes = {}) =>
          (await server.fetchWith(changes, path, { headers: { [appVersionHeader]: "99.0.0" } }))
            .status;
        const ana = { accountId: async () => "ana" };
        server.blocked.changes = false;
        expect(await ask(), path).toBe(401);
        expect(await ask(ana), path).toBe(200);
        server.blocked.changes = true;
        expect(await ask(ana), path).toBe(429);
      }
    });

    test("requests a retry during an outage without overwriting access", async () => {
      await account("ana");
      const store = subscriptionStore(server.db);
      server.store.subscribe("ana");
      const renewal = { type: "RENEWAL", app_user_id: "ana" };
      expect((await post(renewal)).status).toBe(200);
      const before = await store.get("ana");
      expect(before?.active).toBe(true);
      server.store.unreachable = true;
      expect((await post(renewal)).status).toBe(503);
      expect(await store.get("ana")).toEqual(before);
    });
  });
}

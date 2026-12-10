import { createTestApp } from "@capshug/server/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createCapshugClient } from "../../medicines/adapters/http.ts";
import { asNeeded, rejectsWith } from "../../medicines/adapters/testing.ts";
import { testCapshugSubscription } from "./testing.ts";

const url = "http://capshug.test";
const start = Date.parse("2026-12-04T10:00:00.000Z");
let server: Awaited<ReturnType<typeof createTestApp>>;
let now = start;

beforeAll(async () => {
  server = await createTestApp({ now: () => new Date(now).toISOString() });
});

beforeEach(async () => {
  now = start;
  await server.reset();
  server.store.subscribeEveryone = false;
});

afterAll(async () => server?.dispose());

async function signedIn(email = "ana@example.com") {
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "America/Sao_Paulo",
  });
  const session = await client.signUp({ email, password: "correct horse battery" });
  return { client, accountId: session.account.id };
}

const minutes = (count: number) => count * 60 * 1000;

testCapshugSubscription("HTTP subscription with local D1", async () => {
  const { client, accountId } = await signedIn();
  const periodEnd = start + minutes(60);
  return {
    client,
    subscribe: (plan) =>
      server.store.subscribe(
        accountId,
        new Date(periodEnd).toISOString(),
        "app_store",
        plan?.trial,
        plan?.plan,
      ),
    lapse: () => {
      server.store.subscribers.delete(accountId);
      now = periodEnd + minutes(1);
    },
  };
});

const dipirona = (client: Awaited<ReturnType<typeof signedIn>>["client"]) =>
  client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });

test("asks the store once while a subscription is active, and at most once a minute without one", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(60)).toISOString());
  await dipirona(client);
  await dipirona(client);
  await client.listMedicines();
  expect(server.store.checks).toBe(1);

  const other = await signedIn("bia@example.com");
  await rejectsWith(dipirona(other.client), 402, "subscription_required");
  await rejectsWith(dipirona(other.client), 402, "subscription_required");
  expect(server.store.checks).toBe(2);
});

test("changes stop when the period ends and resume within a minute of a renewal", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(5)).toISOString());
  await dipirona(client);
  now = start + minutes(6);
  server.store.end(accountId);
  await rejectsWith(dipirona(client), 402, "subscription_required");
  server.store.subscribe(accountId, new Date(start + minutes(12)).toISOString());
  await rejectsWith(dipirona(client), 402, "subscription_required");
  now += minutes(1);
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
});

test("SUB-5: a lifetime purchase is active with no end, and changes keep going years later", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribe(accountId, null);
  expect(await client.subscription()).toEqual({ active: true, expiresAt: null });
  await dipirona(client);
  now = Date.parse("2031-12-04T10:00:00.000Z");
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
  expect(server.store.checks).toBe(1);
});

test("reading never asks the store", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  expect(await client.listMedicines()).toEqual([]);
  await client.day("2026-12-04");
  await client.history("2026-12-04");
  await client.report({ period: "month" });
  await client.reportPdf({ period: "month", language: "pt-BR" });
  expect(server.store.checks).toBe(0);
});

test("SUB-8: a store outage answers that the check failed, never the paywall", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await rejectsWith(dipirona(client), 503, "subscription_check_failed");
  await rejectsWith(
    client.draftMedicines({ text: "Dipirona 500 mg" }),
    503,
    "subscription_check_failed",
  );
  await rejectsWith(client.subscription(), 503, "subscription_check_failed");
  await rejectsWith(client.subscriptionManagement(), 503, "subscription_check_failed");
});

test("a subscriber keeps changing their medicines through a store outage until the period ends", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(60)).toISOString());
  await dipirona(client);
  server.store.unreachable = true;
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
});

test("ACC-6: deleting a web subscriber's account stops the renewal, deletes the RevenueCat customer and the remembered subscription", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribe(accountId, new Date(start + minutes(60)).toISOString(), "web");
  await dipirona(client);
  expect(await server.rowsIn("subscriptions")).toBe(1);
  expect(await client.subscriptionManagement()).toMatchObject({ store: "web", renews: true });
  await client.deleteAccount();
  expect([...server.store.cancelled]).toEqual([`local-${accountId}`]);
  expect(server.store.deleted).toEqual([accountId]);
  expect(await server.rowsIn("subscriptions")).toBe(0);
  expect(await server.rowsIn("medicines")).toBe(0);
});

test("deleting an account goes through while RevenueCat is down", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await client.deleteAccount();
  expect(await server.rowsIn("user")).toBe(0);
});

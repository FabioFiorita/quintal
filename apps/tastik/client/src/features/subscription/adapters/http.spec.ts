import { createTestApp } from "@tastik/server/testing";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { memorySessionStore } from "../../../session-store.ts";
import { createTastikClient } from "../../lists/adapters/http.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";
import { testTastikSubscription } from "./testing.ts";

const url = "http://tastik.test";
const start = Date.parse("2026-01-01T00:00:00.000Z");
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

async function signedIn(email = "owner@example.com") {
  const client = createTastikClient(url, {
    newId: () => crypto.randomUUID(),
    fetch: server.fetch,
    session: memorySessionStore(),
  });
  const session = await client.signUp({ email, password: "correct horse battery" });
  return { client, accountId: session.account.id };
}

const minutes = (count: number) => count * 60 * 1000;

testTastikSubscription("HTTP subscription with local D1", async () => {
  const { client, accountId } = await signedIn();
  return {
    client,
    subscribe: () => server.store.subscribe(accountId, new Date(start + minutes(60)).toISOString()),
  };
});

test("asks the store once while a subscription is active, and at most once a minute without one", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(60)).toISOString());
  await client.listLists();
  await client.listLists();
  await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
  expect(server.store.checks).toBe(1);

  const other = await signedIn("other@example.com");
  await rejectsWith(other.client.listLists(), 402, "subscription_required");
  await rejectsWith(other.client.listLists(), 402, "subscription_required");
  expect(server.store.checks).toBe(2);
});

test("lists close when the period ends and reopen within a minute of a renewal", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(5)).toISOString());
  expect(await client.listLists()).toEqual([]);
  now = start + minutes(6);
  await rejectsWith(client.listLists(), 402, "subscription_required");
  server.store.subscribers.set(accountId, new Date(start + minutes(12)).toISOString());
  await rejectsWith(client.listLists(), 402, "subscription_required");
  now += minutes(1);
  expect(await client.listLists()).toEqual([]);
});

test("a store outage answers that the check failed, never the paywall", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await rejectsWith(client.listLists(), 503, "subscription_check_failed");
  await rejectsWith(client.subscription(), 503, "subscription_check_failed");
});

test("a subscriber keeps their lists through a store outage until the period ends", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(60)).toISOString());
  await client.listLists();
  server.store.unreachable = true;
  expect(await client.listLists()).toEqual([]);
});

test("deleting a web subscriber's account stops the renewal and deletes the RevenueCat customer", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribe(accountId, new Date(start + minutes(60)).toISOString(), "web");
  expect(await client.subscriptionManagement()).toMatchObject({ store: "web", renews: true });
  await client.deleteAccount();
  expect([...server.store.cancelled]).toEqual([`local-${accountId}`]);
  expect(server.store.deleted).toEqual([accountId]);
});

test("deleting an account goes through while RevenueCat is down", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await client.deleteAccount();
  expect(await server.rowsIn("user")).toBe(0);
});

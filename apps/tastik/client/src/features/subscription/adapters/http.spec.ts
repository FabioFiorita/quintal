import { testSubscriptionClient } from "@quintal/subscriptions/client/testing";
import { beforeEach, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { attach, start, tastikServer } from "../../../server-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";
import { onePixelPng } from "../../lists/adapters/testing.ts";

const server = tastikServer({});

beforeEach(() => {
  server.app.store.subscribeEveryone = false;
});

const at = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000).toISOString();

async function account() {
  const { client, accountId } = await server.signUp();
  return {
    client,
    subscribe: () => server.app.store.subscribe(accountId, at(60)),
    lapse: () => {
      server.app.store.subscribers.delete(accountId);
      server.now = at(61);
    },
  };
}

test("an account without a subscription reads its lists but can't change them", async () => {
  const { client } = await account();
  expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
  expect(await client.listLists()).toEqual([]);
  await rejectsWith(
    client.createList({ id: client.newId(), name: "Packing", kind: "simple" }),
    402,
    "subscription_required",
  );
});

test("after a subscription lapses, the lists still read and every change asks for a subscription", async () => {
  const { client, subscribe, lapse } = await account();
  await subscribe();
  const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
  const item = await client.createItem(list.id, { id: client.newId(), name: "Socks" });
  await lapse();
  expect(await client.subscription()).toEqual({ active: false, expiresAt: null });

  expect((await client.listLists()).map(({ name }) => name)).toEqual(["Packing"]);
  expect((await client.getList(list.id)).items.map(({ name }) => name)).toEqual(["Socks"]);
  expect((await client.search("Socks")).results).toHaveLength(1);
  await client.preferences();
  expect(await client.updatePreferences({ lastListId: list.id })).toMatchObject({
    lastListId: list.id,
  });
  expect(await client.updateListPreferences(list.id, { showCompleted: false })).toMatchObject({
    showCompleted: false,
  });

  for (const change of [
    () => client.createList({ id: client.newId(), name: "Trip", kind: "simple" }),
    () => client.updateList(list.id, { name: "Packed" }),
    () => client.duplicateList(list.id, { id: client.newId(), name: "Packing copy" }),
    () => client.deleteList(list.id),
    () => client.createItem(list.id, { id: client.newId(), name: "Hat" }),
    () => client.updateItem(list.id, item.id, { version: item.version, done: true }),
    () => client.deleteItem(list.id, item.id),
    () => client.createTag(list.id, { id: client.newId(), name: "Clothes" }),
  ]) {
    await rejectsWith(change(), 402, "subscription_required");
  }
  expect((await client.getList(list.id)).items).toMatchObject([{ name: "Socks", done: false }]);
});

test("after a subscription lapses, attachments and their previews still download but can't be added or deleted", async () => {
  const { client, subscribe, lapse } = await account();
  await subscribe();
  const list = await client.createList({ id: client.newId(), name: "Trip", kind: "simple" });
  const item = await client.createItem(list.id, { id: client.newId(), name: "Tickets" });
  const ticket = await client.addAttachment(list.id, item.id, {
    id: client.newId(),
    name: "ticket.png",
    file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
  });
  const photo = await client.addAttachment(list.id, item.id, {
    id: client.newId(),
    name: "photo.png",
    file: new Blob([onePixelPng], { type: "image/png" }),
  });
  await lapse();

  const file = await client.attachmentFile(list.id, item.id, ticket.id);
  expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([1, 2, 3]);
  expect((await client.attachmentThumbnail(list.id, item.id, photo.id)).size).toBeGreaterThan(0);
  await rejectsWith(
    client.addAttachment(list.id, item.id, {
      id: client.newId(),
      name: "receipt.png",
      file: new Blob([new Uint8Array([4])], { type: "image/png" }),
    }),
    402,
    "subscription_required",
  );
  await rejectsWith(
    client.deleteAttachment(list.id, item.id, ticket.id),
    402,
    "subscription_required",
  );
  expect((await client.getList(list.id)).attachments).toEqual([ticket, photo]);
});

testSubscriptionClient(account, rejectsWith);

const packing = (client: TastikClient) =>
  client.createList({ id: client.newId(), name: "Packing", kind: "simple" });

test("changes stop when the period ends and resume within a minute of a renewal", async () => {
  const { client, accountId } = await server.signUp();
  server.app.store.subscribers.set(accountId, at(5));
  await packing(client);
  server.now = at(6);
  server.app.store.end(accountId);
  await rejectsWith(packing(client), 402, "subscription_required");
  server.app.store.subscribe(accountId, at(12));
  await rejectsWith(packing(client), 402, "subscription_required");
  server.now = at(7);
  await packing(client);
  expect(await client.listLists()).toHaveLength(2);
});

test("reading lists never asks the store", async () => {
  const { client } = await server.signUp();
  server.app.store.unreachable = true;
  expect(await client.listLists()).toEqual([]);
  await client.preferences();
  expect(server.app.store.checks).toBe(0);
});

test("a store outage answers that the check failed, never the paywall", async () => {
  const { client } = await server.signUp();
  server.app.store.unreachable = true;
  await rejectsWith(packing(client), 503, "subscription_check_failed");
  await rejectsWith(client.subscription(), 503, "subscription_check_failed");
});

test("a subscriber keeps their lists through a store outage until the period ends", async () => {
  const { client, accountId } = await server.signUp();
  server.app.store.subscribers.set(accountId, at(60));
  await packing(client);
  server.app.store.unreachable = true;
  await packing(client);
  expect(await client.listLists()).toHaveLength(2);
});

test("deleting a web subscriber's account stops the renewal and deletes the RevenueCat customer", async () => {
  const { client, accountId } = await server.signUp();
  server.app.store.subscribe(accountId, at(60), "web");
  expect(await client.subscriptionManagement()).toMatchObject({ store: "web", renews: true });
  await client.deleteAccount();
  expect([...server.app.store.cancelled]).toEqual([`local-${accountId}`]);
  expect(server.app.store.deleted).toEqual([accountId]);
});

test("deletion survives an outage and stops web renewal once RevenueCat recovers", async () => {
  const { client, accountId } = await server.signUp();
  server.app.store.subscribe(accountId, at(60), "web");
  server.app.store.unreachable = true;
  await client.deleteAccount();
  expect(await server.app.rowsIn("user")).toBe(0);
  expect(await server.app.rowsIn("session")).toBe(0);

  await expect(server.app.retryCustomerDeletions()).rejects.toThrow(
    "RevenueCat customer deletion failed",
  );
  expect(server.app.store.deleted).toEqual([]);
  server.app.store.unreachable = false;
  await server.app.retryCustomerDeletions();
  expect([...server.app.store.cancelled]).toEqual([`local-${accountId}`]);
  expect(server.app.store.deleted).toEqual([accountId]);
  await server.app.retryCustomerDeletions();
  expect(server.app.store.deleted).toEqual([accountId]);
});

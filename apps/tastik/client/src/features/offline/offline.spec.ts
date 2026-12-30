import { memoryOfflineStorage } from "@quintal/api/client/testing";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tastik, TastikOfflineError } from "../../product.ts";
import type { TastikSandbox } from "../../sandbox.ts";
import { testTastik } from "../../testing.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
import { deleteItemMutationOptions } from "../lists/delete-item.ts";
import { listQueryOptions } from "../lists/list.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { createTastikQueryClient, keepOffline } from "./query-client.ts";

let client: TastikSandbox;
let queryClient: QueryClient;
let listId: string;
let itemId: string;

beforeEach(async () => {
  client = await testTastik({
    lists: [{ name: "Packing", kind: "simple", items: [{ name: "Passport" }] }],
  });
  queryClient = createTastikQueryClient(client);
  const [packing] = await client.listLists();
  listId = packing!.id;
  const detail = await queryClient.query(listQueryOptions(client, listId));
  itemId = detail.items[0]!.id;
});

afterEach(() => {
  onlineManager.setOnline(true);
  queryClient.clear();
});

function run<Variables>(options: object, variables: Variables) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

test("refuses an edit or a delete made offline and leaves the list as it was", async () => {
  const before = queryClient.getQueryData(listQueryOptions(client, listId).queryKey);
  onlineManager.setOnline(false);
  await expect(
    run(updateItemMutationOptions(client), {
      listId,
      itemId,
      changes: { name: "Visa", version: 1 },
    }),
  ).rejects.toBeInstanceOf(TastikOfflineError);
  await expect(run(deleteItemMutationOptions(client), { listId, itemId })).rejects.toBeInstanceOf(
    TastikOfflineError,
  );
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toEqual(before);
  onlineManager.setOnline(true);
  expect((await client.getList(listId)).items).toMatchObject([{ name: "Passport" }]);
});

test("keeps a tick that was still sending when the app closed, and sends it again", async () => {
  const storage = memoryOfflineStorage("tastik");
  await queryClient.query(tastik.sessionQueryOptions(client));
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  client.holdNext("updateItem");
  void run(updateItemMutationOptions(client), { listId, itemId, changes: { done: true } }).catch(
    () => undefined,
  );
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  stop();
  queryClient.clear();

  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  expect((await client.getList(listId)).items).toMatchObject([{ id: itemId, done: true }]);
  expect(reopened.getQueryState(listQueryOptions(client, listId).queryKey)?.isInvalidated).toBe(
    true,
  );
});

test("keeps an add and a tick made offline across a restart and sends them in order", async () => {
  const storage = memoryOfflineStorage("tastik");
  const { queryKey } = listQueryOptions(client, listId);
  await queryClient.query(tastik.sessionQueryOptions(client));
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  const visa = { id: client.newId(), name: "Visa" };
  void run(createItemMutationOptions(client), { listId, item: visa }).catch(() => undefined);
  void run(updateItemMutationOptions(client), {
    listId,
    itemId: visa.id,
    changes: { done: true },
  }).catch(() => undefined);
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
  stop();
  queryClient.clear();

  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  reopened.mount();
  expect(reopened.getQueryData(queryKey)?.items[1]).toMatchObject({ ...visa, done: true });
  expect(reopened.isMutating()).toBe(2);
  onlineManager.setOnline(true);
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  reopened.unmount();
  reopened.clear();
  expect((await client.getList(listId)).items[1]).toMatchObject({ ...visa, done: true });
});

import { memoryOfflineStorage } from "@quintal/api/client/testing";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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

describe("reopening while the server takes long to say who is signed in", () => {
  function holdSession() {
    const answer = Promise.withResolvers<void>();
    const session = client.session.bind(client);
    vi.spyOn(client, "session").mockImplementationOnce(async (signal) => {
      await answer.promise;
      return session(signal);
    });
    return answer.resolve;
  }

  test("shows the saved lists after two seconds, and sends what was queued only once it answers", async () => {
    const storage = memoryOfflineStorage("tastik");
    const { queryKey } = listQueryOptions(client, listId);
    await queryClient.query(tastik.sessionQueryOptions(client));
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    onlineManager.setOnline(false);
    void run(updateItemMutationOptions(client), { listId, itemId, changes: { done: true } }).catch(
      () => undefined,
    );
    await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
    stop();
    queryClient.clear();
    onlineManager.setOnline(true);

    const answer = holdSession();
    const reopened = createTastikQueryClient(client);
    const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
    expect(reopened.getQueryData(queryKey)?.items[0]).toMatchObject({ id: itemId, done: true });
    expect((await client.getList(listId)).items[0]).toMatchObject({ done: false });
    answer();
    await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
    expect((await client.getList(listId)).items[0]).toMatchObject({ done: true });
    stopReopened();
    reopened.clear();
  });

  test("keeps nothing of someone whose session turns out to be over", async () => {
    const storage = memoryOfflineStorage("tastik");
    const { queryKey } = listQueryOptions(client, listId);
    await queryClient.query(tastik.sessionQueryOptions(client));
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    await vi.waitFor(() => expect(storage.saved()?.clientState.queries).toHaveLength(2));
    stop();
    queryClient.clear();
    await client.signOut();

    const answer = holdSession();
    const reopened = createTastikQueryClient(client);
    const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
    expect(reopened.getQueryData(queryKey)).toBeDefined();
    answer();
    await vi.waitFor(() => expect(reopened.getQueryData(queryKey)).toBeUndefined());
    expect(reopened.getQueryData(tastik.sessionQueryOptions(client).queryKey)).toBeNull();
    stopReopened();
    reopened.clear();
  });

  test("waits for the answer when nobody was signed in, as after Apple or Google sends the browser back", async () => {
    const storage = memoryOfflineStorage("tastik");
    const { queryKey } = tastik.sessionQueryOptions(client);
    queryClient.setQueryData(queryKey, null);
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    await vi.waitFor(() => expect(storage.saved()?.clientState.queries).toHaveLength(1));
    stop();
    queryClient.clear();

    const answer = holdSession();
    const reopened = createTastikQueryClient(client);
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const opened = vi.fn();
    const opening = keepOffline(reopened, storage, { throttleTime: 0 });
    void opening.then(opened);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(opened).not.toHaveBeenCalled();
    vi.useRealTimers();
    answer();
    const stopReopened = await opening;
    expect(reopened.getQueryData(queryKey)?.account.email).toBe("you@example.com");
    stopReopened();
    reopened.clear();
  });
});

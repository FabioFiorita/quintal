import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TastikApiError, TastikOfflineError } from "../../errors.ts";
import { sessionKey, sessionQueryOptions, signOutMutationOptions } from "../account/session.ts";
import { createLocalTastikClient } from "../lists/adapters/local.ts";
import { deleteItemMutationOptions } from "../lists/delete-item.ts";
import { listQueryOptions } from "../lists/list.ts";
import { listsQueryOptions } from "../lists/lists.ts";
import { preferencesQueryOptions, updatePreferencesMutationOptions } from "../lists/preferences.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { keepOffline } from "./persist.ts";
import { createTastikQueryClient } from "./query-client.ts";
import { memoryOfflineStorage } from "./testing.ts";

let client: ReturnType<typeof createLocalTastikClient>;
let queryClient: QueryClient;
let listId: string;
let itemId: string;

beforeEach(async () => {
  client = createLocalTastikClient({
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
  const storage = memoryOfflineStorage();
  await queryClient.query(sessionQueryOptions(client));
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

test("restores only what still matches the contracts", async () => {
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  await queryClient.refetchQueries();
  await vi.waitFor(() => expect(storage.saved()?.clientState.queries).toHaveLength(1));
  stop();
  const saved = storage.saved()!;
  const [query] = saved.clientState.queries;
  const { tags: _tags, ...withoutTags } = query!.state.data as Record<string, unknown>;
  storage.save({
    ...saved,
    clientState: {
      queries: [
        { ...query, state: { ...query!.state, data: withoutTags } },
        {
          ...query,
          queryKey: ["tastik", "search", "milk"],
          queryHash: '["tastik","search","milk"]',
        },
      ],
      mutations: [
        {
          mutationKey: ["tastik", "item-change", "update"],
          scope: { id: "tastik-item-change" },
          state: {
            status: "pending",
            isPaused: true,
            variables: { listId, itemId, changes: { name: "Visa", version: 1 } },
          },
        },
      ],
    },
  });
  const restored = createTastikQueryClient(client);
  const stopRestored = await keepOffline(restored, storage, { throttleTime: 0 });
  stopRestored();
  expect(restored.getQueryCache().getAll()).toEqual([]);
  expect(restored.getMutationCache().getAll()).toEqual([]);
});

test("signing out forgets the lists and the queued changes on the device", async () => {
  const storage = memoryOfflineStorage();
  await queryClient.query(listsQueryOptions(client));
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  void run(updateItemMutationOptions(client), { listId, itemId, changes: { done: true } }).catch(
    () => undefined,
  );
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  await expect(run(signOutMutationOptions(client), undefined)).rejects.toBeInstanceOf(
    TastikOfflineError,
  );
  await vi.waitFor(() => {
    expect(storage.saved()?.clientState.mutations).toEqual([]);
    expect(storage.saved()?.clientState.queries.map((query) => query.queryKey)).toEqual([
      sessionKey,
    ]);
  });
  stop();
});

test("a session for another account clears the previous account's lists", async () => {
  await queryClient.query(listsQueryOptions(client));
  queryClient.setQueryData(sessionKey, {
    account: {
      id: "someone-else",
      email: "someone@example.com",
      name: "",
      emailVerified: true,
      twoFactorEnabled: false,
    },
  });
  await queryClient.query(sessionQueryOptions(client));
  expect(queryClient.getQueryData(listsQueryOptions(client).queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeUndefined();
});

type TestStorage = ReturnType<typeof memoryOfflineStorage>;

async function savedWithLists(storage: TestStorage, throttleTime = 0) {
  await queryClient.query(sessionQueryOptions(client));
  await queryClient.query(listsQueryOptions(client));
  const stop = await keepOffline(queryClient, storage, { throttleTime });
  await queryClient.refetchQueries();
  await vi.waitFor(() => expect(storage.saved()?.clientState.queries).toHaveLength(3), {
    timeout: 3000,
  });
  return stop;
}

function savedNames(storage: TestStorage) {
  return storage.saved()?.clientState.queries.map((query) => query.queryKey[1]) ?? [];
}

function savedSession(storage: TestStorage) {
  const session = storage
    .saved()
    ?.clientState.queries.find((query) => query.queryKey[1] === sessionKey[1]);
  return session && { saved: session.state.data };
}

test("signing out wipes the copy on the device at once, before the next save", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage, 1000);
  await run(signOutMutationOptions(client), undefined);
  expect(savedNames(storage)).not.toContain("lists");
  stop();
});

test("when the server says nobody is signed in, the lists and the copy on the device go", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage, 1000);
  await client.signOut();
  await expect(queryClient.query({ ...listsQueryOptions(client), staleTime: 0 })).rejects.toThrow();
  expect(queryClient.getQueryData(sessionKey)).toBeNull();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeUndefined();
  expect(savedNames(storage)).not.toContain("lists");
  stop();
});

test("a tick refused because the session ended leaves no list in memory or on the device", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage);
  client.failNext("updateItem", new TastikApiError(401, { error: "not_signed_in" }));
  await expect(
    run(updateItemMutationOptions(client), { listId, itemId, changes: { done: true } }),
  ).rejects.toBeInstanceOf(TastikApiError);
  expect(queryClient.getQueryData(sessionKey)).toBeNull();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeUndefined();
  await vi.waitFor(() => expect(savedNames(storage)).toEqual(["session"]));
  stop();
});

test("a preference saved after the session ended elsewhere stays off the device", async () => {
  await queryClient.query(sessionQueryOptions(client));
  await queryClient.query(preferencesQueryOptions(client));
  const release = client.holdNext("updatePreferences");
  const saving = run(updatePreferencesMutationOptions(client), { showCompleted: false });
  await vi.waitFor(() => expect(queryClient.isMutating()).toBe(1));
  client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" }));
  await expect(queryClient.query(listsQueryOptions(client))).rejects.toThrow();
  release();
  await saving;
  expect(queryClient.getQueryData(sessionKey)).toBeNull();
  expect(queryClient.getQueryData(preferencesQueryOptions(client).queryKey)).toBeUndefined();
});

test("a copy saved for someone the server no longer has signed in opens no lists", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage);
  stop();
  await client.signOut();

  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  expect(reopened.getQueryData(sessionKey)).toBeNull();
  expect(reopened.getQueryData(listsQueryOptions(client).queryKey)).toBeUndefined();
  expect(reopened.getQueryData(listQueryOptions(client, listId).queryKey)).toBeUndefined();
  await vi.waitFor(() => expect(savedNames(storage)).toEqual(["session"]));
  stopReopened();
  reopened.clear();
});

test("a copy saved when signed out picks up a new session after returning from external sign-in", async () => {
  const storage = memoryOfflineStorage();
  await client.signOut();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  await queryClient.query(sessionQueryOptions(client));
  await vi.waitFor(() => expect(savedSession(storage)).toEqual({ saved: null }));
  stop();

  await client.signUp({ email: "ana@example.com", password: "correct horse battery staple" });

  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  expect(reopened.getQueryData(sessionKey)).toMatchObject({
    account: { email: "ana@example.com" },
  });
  stopReopened();
  reopened.clear();
});

test("a copy saved with nobody signed in restores no lists, even offline", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage);
  stop();
  const saved = storage.saved()!;
  storage.save({
    ...saved,
    clientState: {
      ...saved.clientState,
      queries: saved.clientState.queries.map((query) =>
        query.queryKey[1] === sessionKey[1]
          ? { ...query, state: { ...query.state, data: null } }
          : query,
      ),
    },
  });
  onlineManager.setOnline(false);
  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  stopReopened();
  expect(
    reopened
      .getQueryCache()
      .getAll()
      .map((query) => query.queryKey),
  ).toEqual([sessionKey]);
  reopened.clear();
});

test("a session check that fails to connect keeps the lists for the next launch", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage);
  stop();

  client.failNext("session", new TypeError("Failed to fetch"));
  const reopened = createTastikQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await reopened.refetchQueries({ queryKey: listsQueryOptions(client).queryKey });
  await vi.waitFor(() => expect(savedNames(storage)).toContain("session"));
  stopReopened();
  reopened.clear();

  onlineManager.setOnline(false);
  const offline = createTastikQueryClient(client);
  const stopOffline = await keepOffline(offline, storage, { throttleTime: 0 });
  stopOffline();
  expect(offline.getQueryData(listQueryOptions(client, listId).queryKey)).toMatchObject({
    name: "Packing",
  });
  offline.clear();
});

test("a server error is not taken for being signed out", async () => {
  await queryClient.query(sessionQueryOptions(client));
  client.failNext("listLists", new TastikApiError(503, { error: "not_signed_in" }));
  await expect(queryClient.query({ ...listsQueryOptions(client), retry: false })).rejects.toThrow();
  expect(queryClient.getQueryData(sessionKey)).not.toBeNull();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeDefined();
});

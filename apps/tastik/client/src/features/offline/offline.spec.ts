import { onlineManager, QueryObserver, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TastikApiError, TastikOfflineError } from "../../errors.ts";
import { subscriptionQueryOptions } from "../subscription/subscription.ts";
import { v4Seed } from "../imports/adapters/fixtures.ts";
import { v4ActiveListsQueryOptions } from "../imports/active-lists.ts";
import { changeNameMutationOptions } from "../account/change-name.ts";
import { sessionKey, sessionQueryOptions } from "../account/session.ts";
import { signOutMutationOptions } from "../account/sign-out.ts";
import { createLocalTastikClient, createLocalTastikWorld } from "../lists/adapters/local.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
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
  const [list] = await client.listLists();
  listId = list!.id;
  const detail = await queryClient.fetchQuery(listQueryOptions(client, listId));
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
  await queryClient.fetchQuery(sessionQueryOptions(client));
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

test("does not queue a tick for a known read-only imported list", async () => {
  const returning = createLocalTastikClient({ subscribed: false });
  await returning.importV4Data(v4Seed);
  const cache = createTastikQueryClient(returning);
  const id = (await returning.v4ActiveLists())!.listIds[0]!;
  await returning.setV4ActiveLists({ listIds: [] });
  await cache.fetchQuery(subscriptionQueryOptions(returning));
  await cache.fetchQuery(v4ActiveListsQueryOptions(returning));
  const detail = listQueryOptions(returning, id);
  const original = await cache.fetchQuery(detail);
  onlineManager.setOnline(false);
  const mutation = cache.getMutationCache().build(cache, updateItemMutationOptions(returning));
  const tick = mutation.execute({
    listId: id,
    itemId: original.items[0]!.id,
    changes: { done: true },
  });
  try {
    await expect(tick).rejects.toMatchObject({ status: 402 });
    expect(cache.getQueryData(detail.queryKey)).toEqual(original);
  } finally {
    cache.clear();
  }
});

test.each([true, false])(
  "rechecks an offline add after reopening with the imported list still selected: %s",
  async (selected) => {
    const returning = createLocalTastikClient({ subscribed: false });
    await returning.importV4Data(v4Seed);
    const active = v4ActiveListsQueryOptions(returning);
    const before = createTastikQueryClient(returning);
    const storage = memoryOfflineStorage();
    await before.fetchQuery(sessionQueryOptions(returning));
    const selection = await before.fetchQuery(active);
    const id = selection!.listIds[0]!;
    const detail = listQueryOptions(returning, id);
    await before.fetchQuery(detail);
    const stop = await keepOffline(before, storage, { throttleTime: 0 });
    onlineManager.setOnline(false);
    const item = { id: returning.newId(), name: "Pears" };
    void before
      .getMutationCache()
      .build(before, createItemMutationOptions(returning))
      .execute({ listId: id, item })
      .catch(() => undefined);
    await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
    stop();
    before.clear();
    const reopened = createTastikQueryClient(returning);
    const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
    reopened.mount();
    const stopDetail = new QueryObserver(reopened, detail).subscribe(() => {});
    const stopActive = new QueryObserver(reopened, active).subscribe(() => {});
    try {
      expect(reopened.getQueryData(active.queryKey)).toEqual(selection);
      expect(reopened.getQueryData(detail.queryKey)?.items.at(-1)).toMatchObject(item);
      if (!selected) await returning.setV4ActiveLists({ listIds: [] });
      onlineManager.setOnline(true);
      await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
      expect(
        (await returning.getList(id)).items.filter((entry) => entry.id === item.id),
      ).toHaveLength(selected ? 1 : 0);
      if (!selected)
        await vi.waitFor(() => {
          expect(reopened.getQueryData(active.queryKey)).toEqual({ listIds: [] });
          expect(reopened.getQueryData(detail.queryKey)?.items).not.toContainEqual(
            expect.objectContaining(item),
          );
        });
    } finally {
      stopDetail();
      stopActive();
      stopReopened();
      reopened.unmount();
      reopened.clear();
    }
  },
);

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
  await queryClient.fetchQuery(listsQueryOptions(client));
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
  await queryClient.fetchQuery(listsQueryOptions(client));
  queryClient.setQueryData(sessionKey, {
    account: {
      id: "someone-else",
      email: "someone@example.com",
      name: "",
      emailVerified: true,
      twoFactorEnabled: false,
    },
  });
  await queryClient.fetchQuery(sessionQueryOptions(client));
  expect(queryClient.getQueryData(listsQueryOptions(client).queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeUndefined();
});

type TestStorage = ReturnType<typeof memoryOfflineStorage>;

async function savedWithLists(storage: TestStorage, throttleTime = 0) {
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient.fetchQuery(listsQueryOptions(client));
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
  await expect(
    queryClient.fetchQuery({ ...listsQueryOptions(client), staleTime: 0 }),
  ).rejects.toThrow();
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
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient.fetchQuery(preferencesQueryOptions(client));
  const release = client.holdNext("updatePreferences");
  const saving = run(updatePreferencesMutationOptions(client), { showCompleted: false });
  await vi.waitFor(() => expect(queryClient.isMutating()).toBe(1));
  client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" }));
  await expect(queryClient.fetchQuery(listsQueryOptions(client))).rejects.toThrow();
  release();
  await saving;
  expect(queryClient.getQueryData(sessionKey)).toBeNull();
  expect(queryClient.getQueryData(preferencesQueryOptions(client).queryKey)).toBeUndefined();
});

test("a name change that lands after the session ended keeps the account off the device", async () => {
  const storage = memoryOfflineStorage();
  const stop = await savedWithLists(storage);
  const release = client.holdNext("changeName");
  const renaming = run(changeNameMutationOptions(client), { name: "Ana" });
  await vi.waitFor(() => expect(queryClient.isMutating()).toBe(1));
  client.failNext("listLists", new TastikApiError(401, { error: "not_signed_in" }));
  await expect(
    queryClient.fetchQuery({ ...listsQueryOptions(client), staleTime: 0 }),
  ).rejects.toThrow();
  release();
  await renaming;
  expect(queryClient.getQueryData(sessionKey)).toBeNull();
  await vi.waitFor(() => expect(savedSession(storage)).toEqual({ saved: null }));
  stop();
});

test("a preference the server saves shows the server's answer", async () => {
  await queryClient.fetchQuery(sessionQueryOptions(client));
  const saved = await run(updatePreferencesMutationOptions(client), { lastListId: listId });
  expect(queryClient.getQueryData(preferencesQueryOptions(client).queryKey)).toEqual(saved);
  expect(saved).toMatchObject({ lastListId: listId });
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
  await queryClient.fetchQuery(sessionQueryOptions(client));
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
  await queryClient.fetchQuery(sessionQueryOptions(client));
  client.failNext("listLists", new TastikApiError(503, { error: "not_signed_in" }));
  await expect(queryClient.fetchQuery(listsQueryOptions(client))).rejects.toThrow();
  expect(queryClient.getQueryData(sessionKey)).not.toBeNull();
  expect(queryClient.getQueryData(listQueryOptions(client, listId).queryKey)).toBeDefined();
});

test("changes queued offline for a list the editor was removed from fail once, and the rest still send", async () => {
  const world = createLocalTastikWorld();
  const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
  const bea = createLocalTastikClient({
    world,
    account: "bea@example.com",
    name: "Bea",
    lists: [{ name: "Packing", kind: "simple", items: [{ name: "Socks" }] }],
  });
  const shared = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
  const lemons = await ana.createItem(shared.id, { id: ana.newId(), name: "Lemons" });
  await bea.acceptInvitation((await ana.invite(shared.id, { email: "bea@example.com" })).id);
  const beaId = (await bea.session())!.account.id;

  const editor = createTastikQueryClient(bea);
  editor.mount();
  await editor.fetchQuery(sessionQueryOptions(bea));
  const lists = new QueryObserver(editor, listsQueryOptions(bea));
  const own = (await lists.refetch()).data!.find((list) => list.role === "owner")!;
  const sharedScreen = new QueryObserver(editor, listQueryOptions(bea, shared.id));
  const stopWatching = [lists.subscribe(() => {}), sharedScreen.subscribe(() => {})];
  const socks = (await editor.fetchQuery(listQueryOptions(bea, own.id))).items[0]!;
  await vi.waitFor(() => expect(sharedScreen.getCurrentResult().data).toBeDefined());

  onlineManager.setOnline(false);
  function queue<Variables>(options: object, variables: Variables) {
    return editor
      .getMutationCache()
      .build(editor, options)
      .execute(variables)
      .then(
        () => "saved",
        (error: unknown) => error,
      );
  }
  const results = Promise.all([
    queue(updateItemMutationOptions(bea), {
      listId: shared.id,
      itemId: lemons.id,
      changes: { done: true },
    }),
    queue(createItemMutationOptions(bea), {
      listId: shared.id,
      item: { id: bea.newId(), name: "Eggs" },
    }),
    queue(updateItemMutationOptions(bea), {
      listId: own.id,
      itemId: socks.id,
      changes: { done: true },
    }),
  ]);
  await vi.waitFor(() =>
    expect(sharedScreen.getCurrentResult().data?.items).toMatchObject([
      { name: "Lemons", done: true },
      { name: "Eggs" },
    ]),
  );

  await ana.removeCollaborator(shared.id, beaId);
  onlineManager.setOnline(true);
  const notFound = { status: 404, body: { error: "list_not_found" } };
  expect(await results).toEqual([
    expect.objectContaining(notFound),
    expect.objectContaining(notFound),
    "saved",
  ]);
  expect(
    editor
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state.failureCount),
  ).toEqual([1, 1, 0]);

  expect((await ana.getList(shared.id)).items).toMatchObject([{ name: "Lemons", done: false }]);
  expect((await bea.getList(own.id)).items).toMatchObject([{ name: "Socks", done: true }]);
  await vi.waitFor(() => {
    expect(lists.getCurrentResult().data?.map((list) => list.id)).toEqual([own.id]);
    expect(sharedScreen.getCurrentResult().error).toMatchObject(notFound);
  });
  stopWatching.forEach((stop) => stop());
  editor.unmount();
  editor.clear();
});

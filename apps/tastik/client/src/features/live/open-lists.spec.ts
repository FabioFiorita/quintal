import { memorySessionStore } from "@quintal/auth/client";
import {
  focusManager,
  onlineManager,
  QueryObserver,
  type QueryClient,
} from "@tanstack/react-query";
import { createTestApp } from "@tastik/server/testing";
import type { ListDetail } from "@tastik/contracts";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createTastikClient } from "../lists/adapters/http.ts";
import { createLocalTastikClient, createLocalTastikWorld } from "../lists/adapters/local.ts";
import { listQueryOptions } from "../lists/list.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { createTastikQueryClient } from "../offline/query-client.ts";

let world: ReturnType<typeof createLocalTastikWorld>;
let ana: ReturnType<typeof createLocalTastikClient>;
let bea: ReturnType<typeof createLocalTastikClient>;
let listId: string;
let lemonsId: string;
let queryClient: QueryClient;

beforeEach(async () => {
  world = createLocalTastikWorld();
  ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
  bea = createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" });
  listId = (await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" })).id;
  lemonsId = (await ana.createItem(listId, { id: ana.newId(), name: "Lemons" })).id;
  await bea.acceptInvitation((await ana.invite(listId, { email: "bea@example.com" })).id);
  queryClient = createTastikQueryClient(ana);
});

afterEach(() => queryClient.clear());

async function openList() {
  const screen = new QueryObserver(queryClient, listQueryOptions(ana, listId));
  const close = screen.subscribe(() => {});
  await vi.waitFor(() => expect(screen.getCurrentResult().data).toBeDefined());
  const shown = () => screen.getCurrentResult().data as ListDetail;
  return { shown, close };
}

test("an open list shows the other person's changes without a refresh", async () => {
  const screen = await openList();
  const eggs = await bea.createItem(listId, { id: bea.newId(), name: "Eggs" });
  await vi.waitFor(() =>
    expect(screen.shown().items.map((item) => item.name)).toEqual(["Lemons", "Eggs"]),
  );
  await bea.updateItem(listId, eggs.id, { done: true });
  await vi.waitFor(() => expect(screen.shown().items[1]).toMatchObject({ done: true }));
  expect(screen.shown().doneCount).toBe(1);
  screen.close();
});

test("a list stops listening once no screen shows it", async () => {
  const first = await openList();
  const second = await openList();
  expect(world.watchers.size).toBe(1);
  first.close();
  expect(world.watchers.size).toBe(1);
  second.close();
  expect(world.watchers.size).toBe(0);
  const again = await openList();
  await vi.waitFor(() => expect(world.watchers.size).toBe(1));
  queryClient.clear();
  expect(world.watchers.size).toBe(0);
  again.close();
});

test("another person's change waits while your own tick is sending, then both show", async () => {
  const screen = await openList();
  const release = ana.holdNext("updateItem");
  const tick = queryClient
    .getMutationCache()
    .build(queryClient, updateItemMutationOptions(ana))
    .execute({ listId, itemId: lemonsId, changes: { done: true } });
  await vi.waitFor(() => expect(screen.shown().items[0]).toMatchObject({ done: true }));

  await bea.createItem(listId, { id: bea.newId(), name: "Eggs" });
  expect(queryClient.getQueryState(listQueryOptions(ana, listId).queryKey)?.fetchStatus).toBe(
    "idle",
  );
  expect(screen.shown().items).toMatchObject([{ name: "Lemons", done: true }]);

  release();
  await tick;
  await vi.waitFor(() =>
    expect(screen.shown().items).toMatchObject([
      { name: "Lemons", done: true },
      { name: "Eggs", done: false },
    ]),
  );
  screen.close();
});

test("a connection that drops right after opening waits for focus or a connection to try again", async () => {
  const server = await createTestApp();
  try {
    let opens = 0;
    const http = createTastikClient("http://tastik.test", {
      fetch: server.fetch,
      session: memorySessionStore(),
      newId: () => crypto.randomUUID(),
      openLiveSocket: (_url, events) => {
        opens += 1;
        queueMicrotask(() => {
          events.open();
          events.close();
        });
        return { close: () => undefined };
      },
    });
    await http.signUp({ email: "ana@example.com", password: "correct horse battery" });
    const list = await http.createList({ id: http.newId(), name: "Groceries", kind: "simple" });
    const dropping = createTastikQueryClient(http);
    const screen = new QueryObserver(dropping, listQueryOptions(http, list.id));
    const close = screen.subscribe(() => {});
    await vi.waitFor(() => expect(opens).toBe(1));
    await vi.waitFor(() =>
      expect(screen.getCurrentResult()).toMatchObject({ status: "success", fetchStatus: "idle" }),
    );
    await http.listLists();
    expect(opens).toBe(1);

    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await vi.waitFor(() => expect(opens).toBe(2));
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await vi.waitFor(() => expect(opens).toBe(3));
    close();
    dropping.clear();
  } finally {
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
    await server.dispose();
  }
});

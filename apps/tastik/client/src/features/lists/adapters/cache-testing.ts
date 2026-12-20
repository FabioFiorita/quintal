import { onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, vi } from "vitest";
import { sessionQueryOptions } from "../../account/session.ts";
import { keepOffline } from "../../offline/persist.ts";
import { createTastikQueryClient } from "../../offline/query-client.ts";
import { memoryOfflineStorage } from "../../offline/testing.ts";
import { createItemMutationOptions } from "../create-item.ts";
import { listQueryOptions } from "../list.ts";
import { listsQueryOptions } from "../lists.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import { later, type ClientTest } from "./client-testing.ts";

export function cacheTests(test: ClientTest) {
  test.for(["rename", "tick", "step", "price"])(
    "a lost create response never grants Undo over another writer's %s",
    async (change, { client, listOf }) => {
      const kind = change === "step" ? "stepper" : change === "price" ? "calculator" : "simple";
      const list = await listOf(kind);
      const queryClient = createTastikQueryClient(client);
      const confirmed = vi.fn();
      const create = client.createItem.bind(client);
      const response = vi.spyOn(client, "createItem").mockImplementationOnce(async (...args) => {
        const added = await create(...args);
        await client.updateItem(
          list.id,
          added.id,
          change === "step"
            ? { count: 3 }
            : change === "price"
              ? { amount: 19.99, version: added.version }
              : change === "tick"
                ? { done: true }
                : { name: "Decaf", version: added.version },
        );
        throw new TypeError("Lost response");
      });
      const add = (name: string) =>
        queryClient
          .getMutationCache()
          .build(queryClient, { ...createItemMutationOptions(client, confirmed), retryDelay: 0 })
          .execute({ listId: list.id, item: { id: client.newId(), name } });
      const replayed = await add("Coffee");
      expect(response).toHaveBeenCalledTimes(2);
      const first = [undefined, { id: replayed.id, name: "Coffee" }];
      expect(confirmed.mock.calls).toEqual([first]);
      expect(replayed).toMatchObject(
        change === "step"
          ? { count: 3 }
          : change === "price"
            ? { amount: 19.99 }
            : change === "tick"
              ? { done: true }
              : { name: "Decaf" },
      );
      const fresh = await add("Tea");
      expect(confirmed.mock.calls).toEqual([first, [fresh, { id: fresh.id, name: "Tea" }]]);
      expect((await client.getList(list.id)).items).toEqual([replayed, fresh]);
      response.mockRestore();
      queryClient.clear();
    },
  );

  test("keeps an add and a tick made offline across a restart and sends them in order", async ({
    client,
    listOf,
  }) => {
    const storage = memoryOfflineStorage();
    const list = await listOf("simple");
    const detail = listQueryOptions(client, list.id);
    const before = createTastikQueryClient(client);
    await before.fetchQuery(sessionQueryOptions(client));
    await before.fetchQuery(detail);
    const stopBefore = await keepOffline(before, storage, { throttleTime: 0 });
    onlineManager.setOnline(false);
    try {
      const itemId = client.newId();
      const mutations = before.getMutationCache();
      void mutations
        .build(before, createItemMutationOptions(client))
        .execute({ listId: list.id, item: { id: itemId, name: "Passport" } })
        .catch(() => undefined);
      void mutations
        .build(before, updateItemMutationOptions(client))
        .execute({ listId: list.id, itemId, changes: { done: true } })
        .catch(() => undefined);
      await vi.waitFor(() =>
        expect(before.getQueryData(detail.queryKey)?.items).toMatchObject([
          { id: itemId, name: "Passport", done: true },
        ]),
      );
      await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
      stopBefore();
      before.clear();

      const after = createTastikQueryClient(client);
      const stopAfter = await keepOffline(after, storage, { throttleTime: 0 });
      after.mount();
      try {
        expect(after.getQueryData(detail.queryKey)?.items).toMatchObject([
          { id: itemId, done: true },
        ]);
        expect(after.isMutating()).toBe(2);
        await after.refetchQueries();
        await vi.waitFor(() =>
          expect(
            after
              .getMutationCache()
              .getAll()
              .map((mutation) => mutation.state.isPaused),
          ).toEqual([true, true]),
        );
        await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
        onlineManager.setOnline(true);
        await vi.waitFor(() => expect(after.isMutating()).toBe(0));
        expect((await client.getList(list.id)).items).toMatchObject([
          { id: itemId, name: "Passport", done: true },
        ]);
      } finally {
        stopAfter();
        after.unmount();
        after.clear();
      }
    } finally {
      onlineManager.setOnline(true);
    }
  });

  test("writes an added item into the cached lists and list without loading them again", async ({
    client,
    clock,
    listOf,
  }) => {
    const queryClient = new QueryClient();
    const stops: (() => void)[] = [];
    try {
      const list = await listOf("simple");
      const lists = listsQueryOptions(client);
      const detail = listQueryOptions(client, list.id);
      stops.push(
        new QueryObserver(queryClient, lists).subscribe(() => undefined),
        new QueryObserver(queryClient, detail).subscribe(() => undefined),
      );
      await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
      const loads = [vi.spyOn(client, "getList"), vi.spyOn(client, "listLists")];
      clock.now = later;
      const item = await queryClient
        .getMutationCache()
        .build(queryClient, createItemMutationOptions(client))
        .execute({ listId: list.id, item: { id: client.newId(), name: "Passport" } });
      for (const load of loads) expect(load).not.toHaveBeenCalled();
      expect(queryClient.getQueryData(detail.queryKey)).toMatchObject({
        items: [item],
        itemCount: 1,
        updatedAt: later,
      });
      expect(queryClient.getQueryData(lists.queryKey)).toEqual(await client.listLists());
    } finally {
      for (const stop of stops) stop();
      queryClient.clear();
    }
  });
}

import { onlineManager } from "@tanstack/react-query";
import { expect, vi } from "vitest";
import { sessionQueryOptions } from "../../account/session.ts";
import { keepOffline } from "../../offline/persist.ts";
import { createTastikQueryClient } from "../../offline/query-client.ts";
import { memoryOfflineStorage } from "../../offline/testing.ts";
import { createItemMutationOptions } from "../create-item.ts";
import { listQueryOptions } from "../list.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import { type ClientTest } from "./client-testing.ts";

export function cacheTests(test: ClientTest) {
  test("keeps an add and a tick made offline across a restart and sends them in order", async ({
    client,
    listOf,
  }) => {
    const storage = memoryOfflineStorage();
    const list = await listOf("simple");
    const detail = listQueryOptions(client, list.id);
    const before = createTastikQueryClient(client);
    await before.query(sessionQueryOptions(client));
    await before.query(detail);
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
}

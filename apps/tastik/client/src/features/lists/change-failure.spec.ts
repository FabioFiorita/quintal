import { MutationObserver, QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { TastikApiError } from "../../errors.ts";
import { createLocalTastikClient } from "./adapters/local.ts";
import { latestChangeFailure, onUnseenRemovalFailure } from "./change-failure.ts";
import { deleteItemMutationOptions } from "./delete-item.ts";
import { deleteListMutationOptions } from "./delete-list.ts";
import { itemChange, listChange } from "./keys.ts";
import { moveItemMutationOptions } from "./move-item.ts";
import { updateItemMutationOptions } from "./update-item.ts";
import { updateListMutationOptions } from "./update-list.ts";

async function setUp() {
  const queryClient = new QueryClient();
  const client = createLocalTastikClient({
    lists: [
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }, { name: "Milk" }] },
      { name: "Kitchen", kind: "kanban", items: [{ name: "Order the sink" }] },
    ],
  });
  const [groceries, kitchen] = await client.listLists();
  const lists = {
    groceries: await client.getList(groceries!.id),
    kitchen: await client.getList(kitchen!.id),
  };
  async function run<Data, Variables, Context>(
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) {
    await queryClient
      .getMutationCache()
      .build(queryClient, options)
      .execute(variables)
      .catch(() => {});
  }
  function failure(mutationKey: readonly unknown[], listId: string, since = 0) {
    const states = queryClient
      .getMutationCache()
      .findAll({ mutationKey })
      .map((mutation) => mutation.state);
    return latestChangeFailure(states, listId, since);
  }
  return { queryClient, client, lists, run, failure };
}

test("an item change that failed is the list's failure until the next change saves", async () => {
  const { client, lists, run, failure } = await setUp();
  const { id: listId, items } = lists.groceries;
  const [eggs, milk] = items;
  const missing = new TastikApiError(404, { error: "item_not_found" });
  client.failNext("updateItem", missing);
  await run(updateItemMutationOptions(client), {
    listId,
    itemId: eggs!.id,
    changes: { done: true },
  });
  expect(failure(itemChange.mutationKey, listId)).toBe(missing);
  expect(failure(itemChange.mutationKey, lists.kitchen.id)).toBeUndefined();

  await run(updateItemMutationOptions(client), {
    listId,
    itemId: milk!.id,
    changes: { done: true },
  });
  expect(failure(itemChange.mutationKey, listId)).toBeUndefined();

  const dropped = new Error("The connection dropped.");
  client.failNext("deleteItem", dropped);
  await run(deleteItemMutationOptions(client), { listId, itemId: milk!.id });
  expect(failure(itemChange.mutationKey, listId)).toBe(dropped);
});

test("a failed kanban move counts as an item change", async () => {
  const { client, lists, run, failure } = await setUp();
  const { id: listId, items } = lists.kitchen;
  const dropped = new Error("The connection dropped.");
  client.failNext("moveItem", dropped);
  await run(moveItemMutationOptions(client), {
    listId,
    itemId: items[0]!.id,
    move: { stage: "doing", before: null },
  });
  expect(failure(itemChange.mutationKey, listId)).toBe(dropped);
});

test("a failed rename or delete is the list's failure, apart from item changes", async () => {
  const { client, lists, run, failure } = await setUp();
  const listId = lists.groceries.id;
  const dropped = new Error("The connection dropped.");
  client.failNext("updateList", dropped);
  await run(updateListMutationOptions(client), { listId, changes: { name: "Food" } });
  expect(failure(listChange.mutationKey, listId)).toBe(dropped);
  expect(failure(itemChange.mutationKey, listId)).toBeUndefined();

  const refused = new TastikApiError(429, { error: "too_many_changes" });
  client.failNext("deleteList", refused);
  await run(deleteListMutationOptions(client), listId);
  expect(failure(listChange.mutationKey, listId)).toBe(refused);
  expect((await client.getList(listId)).name).toBe("Groceries");

  await run(updateListMutationOptions(client), { listId, changes: { name: "Food" } });
  expect(failure(listChange.mutationKey, listId)).toBeUndefined();
});

test("forgets failures from before the screen opened", async () => {
  const { queryClient, client, lists, run, failure } = await setUp();
  const listId = lists.groceries.id;
  client.failNext("updateList", new Error("The connection dropped."));
  await run(updateListMutationOptions(client), { listId, changes: { name: "Food" } });
  const [failed] = queryClient.getMutationCache().findAll({ mutationKey: listChange.mutationKey });
  const openedAfter = (failed?.state.submittedAt ?? 0) + 1;
  expect(failure(listChange.mutationKey, listId, openedAfter)).toBeUndefined();
  expect(failure(listChange.mutationKey, listId, openedAfter - 1)).toBeInstanceOf(Error);
});

test("reports a failed removal only when the row that sent it has left the screen", async () => {
  const { queryClient, client, lists } = await setUp();
  const seen = vi.fn();
  onUnseenRemovalFailure(queryClient, seen);
  const row = () => new MutationObserver(queryClient, deleteListMutationOptions(client));
  const remove = async (error: Error, rowLeaves: boolean) => {
    const refusal = Promise.withResolvers<never>();
    vi.spyOn(client, "deleteList").mockImplementationOnce(() => refusal.promise);
    const observer = row();
    const leave = observer.subscribe(() => undefined);
    const removing = observer.mutate(lists.groceries.id);
    if (rowLeaves) leave();
    refusal.reject(error);
    await expect(removing).rejects.toBe(error);
    leave();
  };
  const dropped = new Error("The connection dropped.");

  await remove(dropped, false);
  expect(seen).not.toHaveBeenCalled();

  await remove(new TastikApiError(401, { error: "not_signed_in" }), true);
  await remove(new TastikApiError(402, { error: "subscription_required" }), true);
  expect(seen).not.toHaveBeenCalled();

  await remove(dropped, true);
  expect(seen.mock.calls).toEqual([[dropped]]);
});

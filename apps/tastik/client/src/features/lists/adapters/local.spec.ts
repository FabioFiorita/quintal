import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test } from "vitest";
import { listTotal } from "../items.ts";
import { listQueryOptions } from "../list.ts";
import { moveItemMutationOptions } from "../move-item.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import { createLocalTastikClient } from "./local.ts";
import { testTastikClient } from "./testing.ts";

testTastikClient("in-memory client", createLocalTastikClient);

const queryClient = new QueryClient();
afterEach(() => queryClient.clear());

test("starts from seeded lists in the order given", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Packing",
        kind: "simple",
        items: [{ name: "Passport", done: true }, { name: "Jacket" }],
      },
      { name: "Trip costs", kind: "calculator", items: [{ name: "Refund", amount: -24 }] },
    ],
  });
  const lists = await client.listLists();
  expect(lists.map((list) => [list.name, list.itemCount, list.doneCount])).toEqual([
    ["Packing", 2, 1],
    ["Trip costs", 1, 0],
  ]);
});

test("a held call has no effect until released", async () => {
  const client = createLocalTastikClient();
  const release = client.holdNext("createList");
  const creation = client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
  expect(await client.listLists()).toEqual([]);
  release();
  expect(await client.listLists()).toEqual([await creation]);
});

test("fails exactly the next call to the selected operation", async () => {
  const client = createLocalTastikClient();
  const error = new Error("Lists unavailable");
  client.failNext("listLists", error);
  await expect(client.listLists()).rejects.toBe(error);
  expect(await client.listLists()).toEqual([]);
});

async function cachedList() {
  const client = createLocalTastikClient({
    lists: [{ name: "Groceries", kind: "stepper", items: [{ name: "Lemons" }, { name: "Eggs" }] }],
  });
  const [list] = await client.listLists();
  if (!list) throw new Error("The seeded list is missing.");
  const detail = listQueryOptions(client, list.id);
  const items = (await queryClient.fetchQuery(detail)).items;
  return { client, list, detail, items };
}

test("shows an item change in the cached list before the server answers", async () => {
  const { client, list, detail, items } = await cachedList();
  const lemons = items[0]!;
  const release = client.holdNext("updateItem");
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, updateItemMutationOptions(client));
  const update = mutation.execute({
    listId: list.id,
    itemId: lemons.id,
    changes: { done: true, count: 3 },
  });
  await expect
    .poll(() => queryClient.getQueryData(detail.queryKey)?.items[0])
    .toMatchObject({ done: true, count: 3 });
  expect(queryClient.getQueryData(detail.queryKey)?.doneCount).toBe(1);
  release();
  await update;
  expect((await client.getList(list.id)).items[0]).toMatchObject({ done: true, count: 3 });
});

test("puts the cached list back when an item change fails", async () => {
  const { client, list, detail, items } = await cachedList();
  const before = queryClient.getQueryData(detail.queryKey);
  client.failNext("updateItem", new Error("Offline"));
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, updateItemMutationOptions(client));
  await expect(
    mutation.execute({ listId: list.id, itemId: items[0]!.id, changes: { done: true } }),
  ).rejects.toThrow("Offline");
  expect(queryClient.getQueryData(detail.queryKey)).toEqual(before);
});

test("shows a move in the cached list before the server answers", async () => {
  const { client, list, detail, items } = await cachedList();
  const [lemons, eggs] = [items[0]!, items[1]!];
  const release = client.holdNext("moveItem");
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, moveItemMutationOptions(client));
  const move = mutation.execute({ listId: list.id, itemId: eggs.id, move: { before: lemons.id } });
  await expect
    .poll(() => queryClient.getQueryData(detail.queryKey)?.items.map((item) => item.name))
    .toEqual(["Eggs", "Lemons"]);
  release();
  await move;
  expect((await client.getList(list.id)).items.map((item) => item.name)).toEqual([
    "Eggs",
    "Lemons",
  ]);
});

test("totals only the calculator amounts, counting refunds as negative", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Moving house",
        kind: "multi",
        items: [
          { name: "Deposit", kind: "calculator", amount: 1500 },
          { name: "Boxes", kind: "stepper", count: 20 },
          { name: "Refund", kind: "calculator", amount: -24.5 },
        ],
      },
    ],
  });
  const [list] = await client.listLists();
  expect(listTotal((await client.getList(list!.id)).items)).toBe(1475.5);
});

test("applies quick changes to an item in the order they were made", async () => {
  const { client, list, detail, items } = await cachedList();
  const lemons = items[0]!;
  const release = client.holdNext("updateItem");
  const update = () =>
    queryClient.getMutationCache().build(queryClient, updateItemMutationOptions(client));
  const first = update().execute({ listId: list.id, itemId: lemons.id, changes: { count: 2 } });
  const second = update().execute({ listId: list.id, itemId: lemons.id, changes: { count: 3 } });
  await expect
    .poll(() => queryClient.getQueryData(detail.queryKey)?.items[0])
    .toMatchObject({ count: 3 });
  release();
  await Promise.all([first, second]);
  expect((await client.getList(list.id)).items[0]).toMatchObject({ count: 3 });
  await expect
    .poll(() => queryClient.getQueryData(detail.queryKey)?.items[0])
    .toMatchObject({ count: 3 });
});

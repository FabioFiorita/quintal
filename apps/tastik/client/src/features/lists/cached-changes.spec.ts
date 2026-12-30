import {
  onlineManager,
  QueryClient,
  QueryObserver,
  type MutationOptions,
} from "@tanstack/react-query";
import type { ListDetail, Lists } from "@tastik/contracts";
import { afterEach, expect, test, vi } from "vitest";
import { TastikApiError } from "../../product.ts";
import type { TastikSandbox } from "../../sandbox.ts";
import { testTastik } from "../../testing.ts";
import { createTastikQueryClient } from "../offline/query-client.ts";
import { bulkItemsMutationOptions } from "./bulk-items.ts";
import { createItemMutationOptions } from "./create-item.ts";
import { createListMutationOptions } from "./create-list.ts";
import { deleteListMutationOptions } from "./delete-list.ts";
import { duplicateListMutationOptions } from "./duplicate-list.ts";
import { listKey, listsKey } from "./keys.ts";
import { listQueryOptions } from "./list.ts";
import { listsQueryOptions } from "./lists.ts";
import { deleteTagMutationOptions } from "./tags.ts";
import { updateItemMutationOptions } from "./update-item.ts";
import { updateListMutationOptions } from "./update-list.ts";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  onlineManager.setOnline(true);
});

async function openGroceries({ live = false } = {}) {
  const client = await testTastik({
    lists: [
      {
        name: "Groceries",
        kind: "simple",
        items: [{ name: "Eggs" }, { name: "Milk", done: true }],
      },
    ],
  });
  const queryClient = live ? createTastikQueryClient(client) : new QueryClient();
  const [summary] = await client.listLists();
  const listId = summary!.id;
  cleanups.push(
    new QueryObserver(queryClient, listsQueryOptions(client)).subscribe(() => undefined),
    new QueryObserver(queryClient, listQueryOptions(client, listId)).subscribe(() => undefined),
  );
  cleanups.push(() => queryClient.clear());
  await vi.waitFor(() => {
    expect(queryClient.getQueryData(listKey(listId))).toBeDefined();
    expect(queryClient.getQueryData(listsKey)).toBeDefined();
  });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  const loads = {
    list: vi.spyOn(client, "getList"),
    lists: vi.spyOn(client, "listLists"),
  };
  return { client, queryClient, listId, loads, ...cached(queryClient, listId) };
}

function cached(queryClient: QueryClient, listId: string) {
  return {
    detail: () => queryClient.getQueryData<ListDetail>(listKey(listId))!,
    summary: () => queryClient.getQueryData<Lists>(listsKey)!.find(({ id }) => id === listId),
  };
}

function send<Data, Variables, Context>(
  queryClient: QueryClient,
  options: MutationOptions<Data, Error, Variables, Context>,
  variables: Variables,
) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

async function serverCopy(client: TastikSandbox, listId: string) {
  const [detail, lists] = await Promise.all([client.getList(listId), client.listLists()]);
  return { detail, summary: lists.find(({ id }) => id === listId) };
}

test("a second kind switch stays on screen while the first one's answer arrives", async () => {
  const { client, queryClient, listId, detail, summary } = await openGroceries();
  const firstAnswer = client.holdNext("updateList");
  const first = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "calculator" },
  });
  await vi.waitFor(() => expect(summary()?.kind).toBe("calculator"));
  const secondAnswer = client.holdNext("updateList");
  const second = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "kanban" },
  });
  await vi.waitFor(() => expect(summary()?.kind).toBe("kanban"));

  firstAnswer();
  await first;
  expect(detail().kind).toBe("kanban");
  expect(summary()?.kind).toBe("kanban");

  secondAnswer();
  await second;
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect({ detail: detail(), summary: summary() }).toEqual(await serverCopy(client, listId));
});

test("switching back to a kind brings back the amounts the server kept", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  await client.updateList(listId, { kind: "calculator" });
  const eggs = (await client.getList(listId)).items[0]!;
  await client.updateItem(listId, eggs.id, { amount: 12.5, version: eggs.version });
  await queryClient.refetchQueries({ queryKey: listKey(listId), exact: true });
  const switchTo = (kind: "simple" | "calculator") =>
    send(queryClient, updateListMutationOptions(client), { listId, changes: { kind } });

  await switchTo("simple");
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  await switchTo("calculator");
  await vi.waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
    expect(detail().items[0]).toMatchObject({ kind: "calculator", amount: 12.5 });
  });
});

test("a rename, icon and color show at once and keep the server's answer without loading again", async () => {
  const { client, queryClient, listId, loads, detail, summary } = await openGroceries();
  const answer = client.holdNext("updateList");
  const changes = { name: "Market", icon: "cart", color: "green" } as const;
  const saving = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { ...changes, kind: undefined },
  });

  await vi.waitFor(() => {
    expect(detail()).toMatchObject(changes);
    expect(summary()).toMatchObject(changes);
  });
  answer();
  await saving;

  expect(loads.list).not.toHaveBeenCalled();
  expect(loads.lists).not.toHaveBeenCalled();
  expect({ detail: detail(), summary: summary() }).toEqual(await serverCopy(client, listId));
});

test("a list change refused for a lapsed subscription or a failure puts the list back", async () => {
  const { client, queryClient, listId, detail, summary } = await openGroceries();
  const before = { detail: detail(), summary: summary() };

  await client.lapse();
  const answer = client.holdNext("updateList");
  const refused = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "calculator", name: "Market" },
  });
  await vi.waitFor(() => expect(summary()?.kind).toBe("calculator"));
  answer();
  await expect(refused).rejects.toMatchObject({ status: 402 });
  expect({ detail: detail(), summary: summary() }).toEqual(before);

  await client.subscribe();
  client.failNext("updateList", new Error("The connection dropped."));
  await expect(
    send(queryClient, updateListMutationOptions(client), { listId, changes: { kind: "stepper" } }),
  ).rejects.toThrow("The connection dropped.");
  expect({ detail: detail(), summary: summary() }).toEqual(before);
});

test("a tick made while the list is still loading loads it again, with what another person added", async () => {
  const { client, queryClient, listId, detail, summary } = await openGroceries();
  await client.createItem(listId, { id: client.newId(), name: "Bread" });
  client.holdNext("getList");
  client.holdNext("listLists");
  void queryClient.invalidateQueries({ queryKey: listsKey });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(2));

  await send(queryClient, updateItemMutationOptions(client), {
    listId,
    itemId: detail().items[0]!.id,
    changes: { done: true },
  });

  await vi.waitFor(() => expect(detail().items.map(({ name }) => name)).toContain("Bread"));
  await vi.waitFor(() => expect(summary()).toMatchObject({ itemCount: 3, doneCount: 2 }));
});

test("a removed link and a switch to a mixed list show right away, with each item's count kept", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  await client.updateList(listId, { kind: "stepper" });
  const eggs = (await client.getList(listId)).items[0]!;
  const { version } = await client.updateItem(listId, eggs.id, {
    url: "https://example.com/eggs",
    count: 3,
    version: eggs.version,
  });
  await queryClient.refetchQueries({ queryKey: listKey(listId), exact: true });

  const itemAnswer = client.holdNext("updateItem");
  const listAnswer = client.holdNext("updateList");
  const unlinked = send(queryClient, updateItemMutationOptions(client), {
    listId,
    itemId: eggs.id,
    changes: { url: null, version },
  });
  await vi.waitFor(() => expect(detail().items[0]).toMatchObject({ url: null, count: 3 }));
  const mixed = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "multi" },
  });
  await vi.waitFor(() => expect(detail().kind).toBe("multi"));
  expect(detail().items[0]).toMatchObject({ kind: "stepper", count: 3 });
  itemAnswer();
  listAnswer();
  await Promise.all([unlinked, mixed]);
});

test("a second edit made before the first is saved builds on it", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  const release = client.holdNext("updateItem");
  const edit = (changes: { name?: string; notes?: string }) =>
    send(queryClient, updateItemMutationOptions(client), {
      listId,
      itemId: detail().items[0]!.id,
      changes: { ...changes, version: detail().items[0]!.version },
    });
  const renamed = edit({ name: "Brown eggs" });
  await vi.waitFor(() => expect(detail().items[0]).toMatchObject({ name: "Brown eggs" }));
  const noted = edit({ notes: "A dozen" });
  release();
  await Promise.all([renamed, noted]);
  expect((await client.getList(listId)).items[0]).toMatchObject({
    name: "Brown eggs",
    notes: "A dozen",
  });
});

test("an edit made on an older version goes back and shows the newer one", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  const eggs = detail().items[0]!;
  await client.updateItem(listId, eggs.id, { name: "Brown eggs", version: eggs.version });

  await expect(
    send(queryClient, updateItemMutationOptions(client), {
      listId,
      itemId: eggs.id,
      changes: { name: "Free-range eggs", version: eggs.version },
    }),
  ).rejects.toEqual(new TastikApiError(409, { error: "item_changed" }));
  await vi.waitFor(() =>
    expect(detail().items[0]).toMatchObject({ name: "Brown eggs", version: eggs.version + 1 }),
  );
});

test("a lapsed subscription's tick or bulk change goes back", async () => {
  const { client, queryClient, listId, detail, summary } = await openGroceries();
  const before = { detail: detail(), summary: summary() };
  await client.lapse();
  await expect(
    send(queryClient, updateItemMutationOptions(client), {
      listId,
      itemId: before.detail.items[0]!.id,
      changes: { done: true },
    }),
  ).rejects.toMatchObject({ status: 402 });
  await expect(
    send(queryClient, bulkItemsMutationOptions(client), {
      listId,
      change: { action: "deleteCompleted" },
    }),
  ).rejects.toMatchObject({ status: 402 });
  expect({ detail: detail(), summary: summary() }).toEqual(before);
});

test("a deleted tag leaves its items in the list, without a tag", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  const tagId = client.newId();
  await client.createTag(listId, { id: tagId, name: "Dairy" });
  const [, milk] = detail().items;
  await client.updateItem(listId, milk!.id, { tagId, version: milk!.version });
  await queryClient.refetchQueries({ queryKey: listKey(listId), exact: true });

  await send(queryClient, deleteTagMutationOptions(client), { listId, tagId });
  expect(detail()).toMatchObject({ tags: [], items: [{ name: "Eggs" }, { tagId: null }] });
});

test("a new, copied or deleted list shows before the server answers and goes back when refused", async () => {
  const { client, queryClient, listId } = await openGroceries();
  const lists = () => queryClient.getQueryData<Lists>(listsKey)!;
  const before = lists();
  const copyId = client.newId();
  const changes = [
    {
      operation: "createList" as const,
      run: () =>
        send(queryClient, createListMutationOptions(client), {
          id: client.newId(),
          name: "Budget",
          kind: "calculator",
        }),
      shows: [{ name: "Budget", role: "owner", showTotal: true, itemCount: 0 }, { id: listId }],
    },
    {
      operation: "duplicateList" as const,
      run: () =>
        send(queryClient, duplicateListMutationOptions(client), {
          listId,
          copy: { id: copyId, name: "Groceries Copy" },
        }),
      shows: [
        { id: copyId, name: "Groceries Copy", shared: false, itemCount: 2, doneCount: 1 },
        { id: listId },
      ],
    },
    {
      operation: "deleteList" as const,
      run: () => send(queryClient, deleteListMutationOptions(client), listId),
      shows: [],
    },
  ];
  for (const { operation, run, shows } of changes) {
    const refusal = Promise.withResolvers<never>();
    const refusing = vi.spyOn(client, operation).mockImplementationOnce(() => refusal.promise);
    const sending = run();
    await vi.waitFor(() => expect(lists()).toMatchObject(shows));
    expect(lists()).toHaveLength(shows.length);
    expect(queryClient.isMutating()).toBe(1);

    refusal.reject(new TastikApiError(409, { error: "list_limit_reached" }));
    await expect(sending).rejects.toMatchObject({ status: 409 });
    expect(lists()).toEqual(before);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(lists()).toEqual(before);
    refusing.mockRestore();
  }
});

test("an added item the server refuses leaves the list", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  client.failNext("createItem", new TastikApiError(409, { error: "item_limit_reached" }));
  const sending = send(queryClient, createItemMutationOptions(client), {
    listId,
    item: { id: client.newId(), name: "Rice" },
  });
  await expect(sending).rejects.toMatchObject({ status: 409 });
  expect(detail().items.map(({ name }) => name)).toEqual(["Eggs", "Milk"]);
});

test("with the list open live, an added item shows once and the list reloads once for the change", async () => {
  const { client, queryClient, listId, loads, detail } = await openGroceries({ live: true });
  const itemId = client.newId();
  await send(queryClient, createItemMutationOptions(client), {
    listId,
    item: { id: itemId, name: "Bread" },
  });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));

  expect(detail().items.filter(({ id }) => id === itemId)).toHaveLength(1);
  expect(loads.list).toHaveBeenCalledOnce();
  expect(loads.lists).toHaveBeenCalledOnce();
  expect(detail()).toEqual((await serverCopy(client, listId)).detail);
});

test("an added item stays on screen when another view of the list opens before the server answers", async () => {
  const { client, queryClient, listId, loads, detail } = await openGroceries({ live: true });
  const answer = client.holdNext("createItem");
  const itemId = client.newId();
  const adding = send(queryClient, createItemMutationOptions(client), {
    listId,
    item: { id: itemId, name: "Bread" },
  });
  await vi.waitFor(() => expect(detail().items.map(({ name }) => name)).toContain("Bread"));

  cleanups.push(
    new QueryObserver(queryClient, listQueryOptions(client, listId)).subscribe(() => undefined),
  );
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(detail().items.map(({ name }) => name)).toEqual(["Eggs", "Milk", "Bread"]);
  expect(loads.list).not.toHaveBeenCalled();

  answer();
  await adding;
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(loads.list).toHaveBeenCalledOnce();
  expect(detail()).toEqual((await serverCopy(client, listId)).detail);
});

test("sends a tick again after a dropped connection", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  client.failNext("updateItem", new TypeError("Failed to fetch"));
  await send(
    queryClient,
    { ...updateItemMutationOptions(client), retryDelay: 0 },
    { listId, itemId: detail().items[0]!.id, changes: { done: true } },
  );
  expect((await client.getList(listId)).items[0]).toMatchObject({ done: true });
});

test("applies quick changes to an item in the order they were made", async () => {
  const { client, queryClient, listId, detail } = await openGroceries();
  await client.updateList(listId, { kind: "stepper" });
  await queryClient.refetchQueries({ queryKey: listKey(listId), exact: true });
  const release = client.holdNext("updateItem");
  const count = (to: number) =>
    send(queryClient, updateItemMutationOptions(client), {
      listId,
      itemId: detail().items[0]!.id,
      changes: { count: to },
    });
  const first = count(2);
  const second = count(3);
  await vi.waitFor(() => expect(detail().items[0]).toMatchObject({ count: 3 }));
  release();
  await Promise.all([first, second]);
  expect((await client.getList(listId)).items[0]).toMatchObject({ count: 3 });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(detail().items[0]).toMatchObject({ count: 3 });
});

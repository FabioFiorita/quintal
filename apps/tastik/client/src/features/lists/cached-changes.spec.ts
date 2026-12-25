import {
  onlineManager,
  QueryClient,
  QueryObserver,
  type MutationOptions,
} from "@tanstack/react-query";
import type { ListDetail, Lists } from "@tastik/contracts";
import { afterEach, expect, test, vi } from "vitest";
import { TastikApiError, TastikOfflineError } from "../../errors.ts";
import { createTastikQueryClient } from "../offline/query-client.ts";
import { createLocalTastikClient, type LocalTastikClient } from "./adapters/local.ts";
import { bulkItemsMutationOptions } from "./bulk-items.ts";
import { createItemMutationOptions } from "./create-item.ts";
import { createListMutationOptions } from "./create-list.ts";
import { deleteListMutationOptions } from "./delete-list.ts";
import { duplicateItemMutationOptions } from "./duplicate-item.ts";
import { duplicateListMutationOptions } from "./duplicate-list.ts";
import { listKey, listsKey } from "./keys.ts";
import { updateListPreferencesMutationOptions } from "./list-preferences.ts";
import { listQueryOptions } from "./list.ts";
import { listsQueryOptions } from "./lists.ts";
import { deleteTagMutationOptions, renameTagMutationOptions } from "./tags.ts";
import { updateItemMutationOptions } from "./update-item.ts";
import { updateListMutationOptions } from "./update-list.ts";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  onlineManager.setOnline(true);
});

async function openGroceries({ live = false } = {}) {
  const client = createLocalTastikClient({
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

async function serverCopy(client: LocalTastikClient, listId: string) {
  const [detail, lists] = await Promise.all([client.getList(listId), client.listLists()]);
  return { detail, summary: lists.find(({ id }) => id === listId) };
}

test("a kind switch shows on the open list and in the lists before the server answers", async () => {
  const { client, queryClient, listId, loads, detail, summary } = await openGroceries();
  const answer = client.holdNext("updateList");
  const switching = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "kanban" },
  });

  await vi.waitFor(() => {
    expect(detail()).toMatchObject({
      kind: "kanban",
      items: [
        { name: "Eggs", kind: "kanban", stage: "todo" },
        { name: "Milk", kind: "kanban", stage: "done" },
      ],
    });
    expect(summary()?.kind).toBe("kanban");
  });
  expect(queryClient.isMutating()).toBe(1);
  expect(loads.list).not.toHaveBeenCalled();

  answer();
  await switching;
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(loads.list).toHaveBeenCalledOnce();
  expect({ detail: detail(), summary: summary() }).toEqual(await serverCopy(client, listId));
});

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
  const saving = send(queryClient, updateListMutationOptions(client), { listId, changes });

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

  client.lapse();
  const answer = client.holdNext("updateList");
  const refused = send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "calculator", name: "Market" },
  });
  await vi.waitFor(() => expect(summary()?.kind).toBe("calculator"));
  answer();
  await expect(refused).rejects.toMatchObject({ status: 402 });
  expect({ detail: detail(), summary: summary() }).toEqual(before);

  client.subscribe();
  client.failNext("updateList", new Error("The connection dropped."));
  await expect(
    send(queryClient, updateListMutationOptions(client), { listId, changes: { kind: "stepper" } }),
  ).rejects.toThrow("The connection dropped.");
  expect({ detail: detail(), summary: summary() }).toEqual(before);
});

test("a list change made offline is refused and leaves the list as it was", async () => {
  const { client, queryClient, listId, detail, summary } = await openGroceries({ live: true });
  const before = { detail: detail(), summary: summary() };
  onlineManager.setOnline(false);
  await expect(
    send(queryClient, updateListMutationOptions(client), { listId, changes: { kind: "kanban" } }),
  ).rejects.toBeInstanceOf(TastikOfflineError);
  expect({ detail: detail(), summary: summary() }).toEqual(before);
});

test("a tick shows on the list and its counts at once and keeps the server's answer without loading again", async () => {
  const { client, queryClient, listId, loads, detail, summary } = await openGroceries();
  const eggs = detail().items[0]!;
  const answer = client.holdNext("updateItem");
  const ticking = send(queryClient, updateItemMutationOptions(client), {
    listId,
    itemId: eggs.id,
    changes: { done: true },
  });

  await vi.waitFor(() => {
    expect(detail().items[0]).toMatchObject({ id: eggs.id, done: true });
    expect(summary()?.doneCount).toBe(2);
  });
  answer();
  await ticking;

  expect(loads.list).not.toHaveBeenCalled();
  expect(loads.lists).not.toHaveBeenCalled();
  expect({ detail: detail(), summary: summary() }).toEqual(await serverCopy(client, listId));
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
  client.lapse();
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

test("a copied item shows under its source at once and becomes the server's copy", async () => {
  const { client, queryClient, listId, loads, detail, summary } = await openGroceries();
  const [eggs, milk] = detail().items;
  const copyId = client.newId();
  const answer = client.holdNext("duplicateItem");
  const copying = send(queryClient, duplicateItemMutationOptions(client), {
    listId,
    itemId: eggs!.id,
    copy: { id: copyId },
  });

  await vi.waitFor(() =>
    expect(detail().items.map(({ id }) => id)).toEqual([eggs!.id, copyId, milk!.id]),
  );
  expect(summary()?.itemCount).toBe(3);
  answer();
  await copying;

  expect(loads.list).not.toHaveBeenCalled();
  expect({ detail: detail(), summary: summary() }).toEqual(await serverCopy(client, listId));
});

test("a renamed tag shows at once and keeps the server's answer without loading again", async () => {
  const { client, queryClient, listId, loads, detail } = await openGroceries();
  const tagId = client.newId();
  await client.createTag(listId, { id: tagId, name: "Dairy" });
  await queryClient.refetchQueries({ queryKey: listKey(listId), exact: true });
  loads.list.mockClear();

  const answer = client.holdNext("renameTag");
  const renaming = send(queryClient, renameTagMutationOptions(client), {
    listId,
    tagId,
    name: " Fridge ",
  });
  await vi.waitFor(() => expect(detail().tags).toEqual([{ id: tagId, name: "Fridge" }]));
  answer();
  await renaming;

  expect(loads.list).not.toHaveBeenCalled();
  expect(detail().tags).toEqual((await client.getList(listId)).tags);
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

test("a new, copied or deleted list changes the lists without loading them again", async () => {
  const { client, queryClient, listId, loads } = await openGroceries();
  const lists = () => queryClient.getQueryData<Lists>(listsKey)!.map(({ name }) => name);

  const created = await send(queryClient, createListMutationOptions(client), {
    id: client.newId(),
    name: "Trip",
    kind: "simple",
  });
  expect(lists()).toEqual(["Trip", "Groceries"]);

  await send(queryClient, duplicateListMutationOptions(client), {
    listId,
    copy: { id: client.newId(), name: "Groceries Copy" },
  });
  expect(lists()).toEqual(["Groceries Copy", "Trip", "Groceries"]);

  await send(queryClient, deleteListMutationOptions(client), created.id);
  expect(lists()).toEqual(["Groceries Copy", "Groceries"]);

  expect(loads.lists).not.toHaveBeenCalled();
  expect(queryClient.getQueryData<Lists>(listsKey)).toEqual(await client.listLists());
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

test("a change someone else made during a view setting save loads once the save is done", async () => {
  const { client, queryClient, listId, loads, detail } = await openGroceries({ live: true });
  const answer = client.holdNext("updateListPreferences");
  const saving = send(queryClient, updateListPreferencesMutationOptions(client), {
    listId,
    changes: { showCompleted: false },
  });
  await vi.waitFor(() => expect(detail().preferences.showCompleted).toBe(false));
  const eggs = detail().items[0]!;
  await client.updateItem(listId, eggs.id, { name: "Brown eggs", version: eggs.version });
  expect(loads.list).not.toHaveBeenCalled();

  answer();
  await saving;
  await vi.waitFor(() => expect(detail().items[0]?.name).toBe("Brown eggs"));
});

test("keeps the latest visibility choice when the first save is slow", async () => {
  const { client, queryClient, listId, detail } = await openGroceries({ live: true });
  const change = (showCompleted: boolean) =>
    send(queryClient, updateListPreferencesMutationOptions(client), {
      listId,
      changes: { showCompleted },
    });
  const release = client.holdNext("updateListPreferences");
  const first = change(false);
  await vi.waitFor(() => expect(detail().preferences.showCompleted).toBe(false));
  const second = change(true);
  await vi.waitFor(() => expect(detail().preferences.showCompleted).toBe(true));
  release();
  await Promise.all([first, second]);
  expect((await client.getList(listId)).preferences.showCompleted).toBe(true);
});
test("a refused view change leaves another list's new count alone", async () => {
  const { client, queryClient, listId, detail } = await openGroceries({ live: true });
  const other = await client.createList({ id: client.newId(), kind: "simple", name: "Kitchen" });
  await queryClient.query(listsQueryOptions(client));
  await queryClient.query(listQueryOptions(client, other.id));
  const refusal = Promise.withResolvers<never>();
  vi.spyOn(client, "updateListPreferences").mockImplementationOnce(() => refusal.promise);
  const saving = send(queryClient, updateListPreferencesMutationOptions(client), {
    listId,
    changes: { showCompleted: false },
  });
  await vi.waitFor(() => expect(detail().preferences.showCompleted).toBe(false));
  await send(queryClient, createItemMutationOptions(client), {
    listId: other.id,
    item: { name: "Coffee", id: client.newId() },
  });
  refusal.reject(new Error("refused"));
  await expect(saving).rejects.toThrow("refused");
  expect(detail().preferences.showCompleted).toBe(true);
  expect(cached(queryClient, other.id).summary()?.itemCount).toBe(1);
});

test("keeps the last total setting when the first save is slow", async () => {
  const { client, queryClient, listId, detail } = await openGroceries({ live: true });
  await send(queryClient, updateListMutationOptions(client), {
    listId,
    changes: { kind: "calculator", showTotal: true },
  });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  const change = (showTotal: boolean) =>
    send(queryClient, updateListMutationOptions(client), { listId, changes: { showTotal } });
  const release = client.holdNext("updateList");
  const first = change(false);
  await vi.waitFor(() => expect(detail().showTotal).toBe(false));
  const second = change(true);
  await vi.waitFor(() => expect(detail().showTotal).toBe(true));
  release();
  await Promise.all([first, second]);
  expect((await client.getList(listId)).showTotal).toBe(true);
});

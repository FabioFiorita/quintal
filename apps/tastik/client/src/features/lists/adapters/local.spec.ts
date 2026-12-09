import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test } from "vitest";
import { listTotal } from "@tastik/contracts";
import { sortedLists, taggedWith, tagSections, visibleItems } from "../items.ts";
import { searchable, searchQueryOptions } from "../search.ts";
import { listQueryOptions } from "../list.ts";
import { moveItemMutationOptions } from "../move-item.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import { smartAddMutationOptions } from "../smart-add.ts";
import { describeListMutationOptions } from "../describe-list.ts";
import { listsQueryOptions } from "../lists.ts";
import { endCachedChanges } from "@quintal/api/client";
import { TastikApiError } from "../../../errors.ts";
import { localPassword } from "@quintal/auth/client/local";
import {
  createLocalTastikClient,
  createLocalTastikWorld,
  type LocalTastikClient,
} from "./local.ts";
import { testTastikSharing } from "./sharing-testing.ts";
import { testAttachments } from "./attachments-testing.ts";
import { testTastikClient } from "./testing.ts";
import { testSmartLists } from "./ai-testing.ts";
import { testStarterList } from "./starter-list-testing.ts";

testTastikClient("in-memory client", createLocalTastikClient);
testAttachments("in-memory attachments", createLocalTastikClient);

testTastikSharing("in-memory clients sharing one world", (sources) => {
  const world = createLocalTastikWorld();
  const people: LocalTastikClient[] = [];
  return {
    async person(account, name) {
      const client = createLocalTastikClient({ ...sources, world, account, name });
      people.push(client);
      return client;
    },
    async lapse(person) {
      people.find((client) => client === person)?.lapse();
    },
    async unverified(email) {
      const client = createLocalTastikClient({ ...sources, world, account: null });
      await client.signUp({ email, password: localPassword });
      return {
        client,
        verify: async () => client.openLink(client.lastEmail(email, "verify_email")?.link ?? ""),
      };
    },
  };
});

testSmartLists("in-memory Smart Add and Describe a list", (sources) => {
  const world = createLocalTastikWorld();
  const people: LocalTastikClient[] = [];
  return {
    async person(account, name) {
      const client = createLocalTastikClient({ ...sources, world, account, name });
      people.push(client);
      return client;
    },
    async lapse(person) {
      people.find((client) => client === person)?.lapse();
    },
    model: {
      answer: (...outputs) => world.ai.answer(...outputs),
      breakDown: () => {
        world.ai.unreachable = true;
      },
      repair: () => {
        world.ai.unreachable = false;
      },
    },
  };
});

testStarterList("in-memory starter list", (sources) => {
  const world = createLocalTastikWorld();
  const device = () =>
    createLocalTastikClient({
      ...sources,
      world,
      account: "ana@example.com",
      newAccountId: () => "local-ana",
    });
  return {
    device: async () => device(),
    anotherDevice: async () => device(),
    async lapse(client) {
      (client as LocalTastikClient).lapse();
    },
  };
});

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

test("Smart Add puts its items into the cached list and marks the lists for a refresh", async () => {
  const { client, list, detail } = await cachedList();
  const lists = listsQueryOptions(client);
  await queryClient.fetchQuery(lists);
  client.ai.answer({
    items: [{ name: "Coffee", kind: null, count: 2, amount: null, stage: null }],
  });
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, smartAddMutationOptions(client));
  const { items } = await mutation.execute({ listId: list.id, note: "2 coffee" });
  expect(queryClient.getQueryData(detail.queryKey)).toMatchObject({
    itemCount: 3,
    items: [{ name: "Lemons" }, { name: "Eggs" }, items[0]],
  });
  expect(queryClient.getQueryState(lists.queryKey)?.isInvalidated).toBe(true);
});

test("a list made from a description opens from the cache", async () => {
  const client = createLocalTastikClient();
  client.ai.answer({
    name: "Beach weekend",
    kind: "simple",
    icon: "luggage",
    items: ["Towels", "Hats", "Book", "Sunscreen"].map((name) => ({
      name,
      kind: null,
      count: null,
      amount: null,
      stage: null,
    })),
  });
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, describeListMutationOptions(client));
  const created = await mutation.execute({ id: client.newId(), description: "Beach weekend" });
  expect(queryClient.getQueryData(listQueryOptions(client, created.id).queryKey)).toEqual(created);
});

test("an AI answer that arrives after signing out stays out of the cache", async () => {
  const { client, list, detail } = await cachedList();
  const before = queryClient.getQueryData(detail.queryKey);
  client.ai.answer({
    items: [{ name: "Coffee", kind: null, count: null, amount: null, stage: null }],
  });
  const release = client.holdNext("smartAddItems");
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, smartAddMutationOptions(client));
  const adding = mutation.execute({ listId: list.id, note: "coffee" });
  await expect.poll(() => mutation.state.status).toBe("pending");
  endCachedChanges(queryClient);
  release();
  await adding;
  expect(queryClient.getQueryData(detail.queryKey)).toEqual(before);
});

test("puts the cached list back when an item change fails", async () => {
  const { client, list, detail, items } = await cachedList();
  const before = queryClient.getQueryData(detail.queryKey);
  const missing = new TastikApiError(404, { error: "item_not_found" });
  client.failNext("updateItem", missing);
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, updateItemMutationOptions(client));
  await expect(
    mutation.execute({ listId: list.id, itemId: items[0]!.id, changes: { done: true } }),
  ).rejects.toBe(missing);
  expect(queryClient.getQueryData(detail.queryKey)).toEqual(before);
});

test("sends a tick again after a dropped connection or a busy server", async () => {
  const { client, list, items } = await cachedList();
  client.failNext("updateItem", new TypeError("Failed to fetch"));
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, { ...updateItemMutationOptions(client), retryDelay: 0 });
  await expect(
    mutation.execute({ listId: list.id, itemId: items[0]!.id, changes: { done: true } }),
  ).resolves.toMatchObject({ done: true });
  expect((await client.getList(list.id)).items[0]).toMatchObject({ done: true });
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

test("totals what's left: unticked amounts only, never stepper counts", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Trip costs",
        kind: "calculator",
        items: [
          { name: "Hotel", amount: 420 },
          { name: "Train", amount: 35, done: true },
          { name: "Refund", amount: -12 },
        ],
      },
      {
        name: "Barbecue",
        kind: "multi",
        items: [
          { name: "Sausages", kind: "stepper", count: 6 },
          { name: "Charcoal", kind: "calculator", amount: 10 },
        ],
      },
    ],
  });
  const [trip, barbecue] = await client.listLists();
  expect(listTotal((await client.getList(trip!.id)).items)).toBe(408);
  expect(listTotal((await client.getList(barbecue!.id)).items)).toBe(10);
});

test("shows rows in the chosen order, hiding completed ones when asked", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Groceries",
        kind: "simple",
        items: [{ name: "eggs" }, { name: "Bread", done: true }, { name: "apples" }],
      },
    ],
  });
  const [list] = await client.listLists();
  const { items } = await client.getList(list!.id);
  const names = (preferences: Parameters<typeof visibleItems>[1]) =>
    visibleItems(items, preferences).map((item) => item.name);
  expect(names({ showCompleted: true, itemSort: { by: "manual", ascending: true } })).toEqual([
    "eggs",
    "Bread",
    "apples",
  ]);
  expect(names({ showCompleted: true, itemSort: { by: "name", ascending: false } })).toEqual([
    "eggs",
    "Bread",
    "apples",
  ]);
  expect(names({ showCompleted: false, itemSort: { by: "name", ascending: true } })).toEqual([
    "apples",
    "eggs",
  ]);
  expect(names({ showCompleted: true, itemSort: { by: "manual", ascending: false } })).toEqual([
    "apples",
    "Bread",
    "eggs",
  ]);
});

test("sorts your lists by name, ignoring case, or by date in either direction", async () => {
  let second = 0;
  const client = createLocalTastikClient({
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, second++)).toISOString(),
    lists: [
      { name: "packing", kind: "simple" },
      { name: "Groceries", kind: "simple" },
      { name: "Trip", kind: "simple" },
    ],
  });
  const lists = await client.listLists();
  const names = (sort: Parameters<typeof sortedLists>[1]) =>
    sortedLists(lists, sort).map((list) => list.name);
  expect(names({ by: "name", ascending: true })).toEqual(["Groceries", "packing", "Trip"]);
  expect(names({ by: "created", ascending: true })).toEqual(["Trip", "Groceries", "packing"]);
  expect(names({ by: "created", ascending: false })).toEqual(["packing", "Groceries", "Trip"]);
});

test("groups items by tag name, with untagged ones last, and filters by a tag", async () => {
  const client = createLocalTastikClient({
    lists: [
      { name: "Chores", kind: "simple", items: [{ name: "A" }, { name: "B" }, { name: "C" }] },
    ],
  });
  const [list] = await client.listLists();
  const home = await client.createTag(list!.id, { id: client.newId(), name: "home" });
  const garden = await client.createTag(list!.id, { id: client.newId(), name: "Garden" });
  await client.createTag(list!.id, { id: client.newId(), name: "Unused" });
  const [a, b] = (await client.getList(list!.id)).items;
  await client.updateItem(list!.id, a!.id, { tagId: home.id, version: a!.version });
  await client.updateItem(list!.id, b!.id, { tagId: garden.id, version: b!.version });
  const { items, tags } = await client.getList(list!.id);
  expect(
    tagSections(items, tags).map((section) => [
      section.tag?.name ?? null,
      section.items.map((item) => item.name),
    ]),
  ).toEqual([
    ["Garden", ["B"]],
    ["home", ["A"]],
    [null, ["C"]],
  ]);
  expect(taggedWith(items, home.id).map((item) => item.name)).toEqual(["A"]);
  expect(taggedWith(items, undefined)).toHaveLength(3);
});

test("stops at 50 search results and says there are more", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Pantry",
        kind: "simple",
        items: Array.from({ length: 51 }, (_, index) => ({ name: `Milk ${index}` })),
      },
    ],
  });
  const found = await client.search("milk");
  expect(found.results).toHaveLength(50);
  expect(found.more).toBe(true);
});

test("asks the server only from three characters", async () => {
  const client = createLocalTastikClient();
  expect(searchable("mi")).toBe(false);
  expect(searchQueryOptions(client, " mi ").enabled).toBe(false);
  expect(searchQueryOptions(client, "mil").enabled).toBe(true);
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

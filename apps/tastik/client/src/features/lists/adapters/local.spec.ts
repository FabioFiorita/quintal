import { aiChoices, askBeforeAi } from "@quintal/ai/client";
import { memoryStorage } from "@quintal/api/client/local";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test } from "vitest";
import { listTotal, tickedTotal, visibleItems } from "@tastik/contracts";
import { taggedWith, tagSections } from "../items.ts";
import { listQueryOptions } from "../list.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import { smartAddMutationOptions } from "../smart-add.ts";
import { forgetAccountChanges } from "@quintal/api/client";
import { localPassword } from "@quintal/auth/client/local";
import {
  createLocalTastikClient,
  createLocalTastikWorld,
  type LocalTastikClient,
  type TastikClientSources,
} from "./local.ts";
import { testTastikSharing } from "./sharing-testing.ts";
import { testAttachments } from "./attachments-testing.ts";
import { testTastikClient } from "./testing.ts";
import { testSmartLists, type SmartListsSetup } from "./ai-testing.ts";
import { testOrganize } from "./organize-testing.ts";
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

function smartLists(sources: TastikClientSources): SmartListsSetup {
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
}

testSmartLists("in-memory Smart Add and the list chat", smartLists);
testOrganize("in-memory Organize", smartLists);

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

async function cachedList() {
  const client = createLocalTastikClient({
    lists: [{ name: "Groceries", kind: "stepper", items: [{ name: "Lemons" }, { name: "Eggs" }] }],
  });
  const [list] = await client.listLists();
  if (!list) throw new Error("The seeded list is missing.");
  const detail = listQueryOptions(client, list.id);
  const items = (await queryClient.query(detail)).items;
  return { client, list, detail, items };
}

test("an AI answer that arrives after signing out stays out of the cache", async () => {
  const { client, list, detail } = await cachedList();
  const before = queryClient.getQueryData(detail.queryKey);
  client.ai.answer({
    items: [{ name: "Coffee", kind: null, count: null, amount: null, stage: null }],
  });
  const release = client.holdNext("smartAddItems");
  const permission = await askBeforeAi(aiChoices(memoryStorage())("ana"), async () => true);
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, smartAddMutationOptions(client));
  const adding = mutation.execute({ listId: list.id, note: "coffee", permission: permission! });
  await expect.poll(() => mutation.state.status).toBe("pending");
  forgetAccountChanges(queryClient);
  release();
  await adding;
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

test("totals what's left: each unticked amount times how many, never stepper counts", async () => {
  const client = createLocalTastikClient({
    lists: [
      {
        name: "Trip costs",
        kind: "calculator",
        items: [
          { name: "Hotel", amount: 420 },
          { name: "Train", count: 2, amount: 35, done: true },
          { name: "Refund", amount: -12 },
          { name: "Lunch", count: 3, amount: 10 },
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
  expect(listTotal((await client.getList(trip!.id)).items)).toBe(438);
  expect(listTotal((await client.getList(barbecue!.id)).items)).toBe(10);
  expect(tickedTotal((await client.getList(trip!.id)).items)).toBe(70);
  expect(tickedTotal((await client.getList(barbecue!.id)).items)).toBeUndefined();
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

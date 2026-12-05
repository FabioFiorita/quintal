import type { V4ImportPayload } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "../../lists/adapters/local.ts";
import { rejectsWith, testLimits } from "../../lists/adapters/testing.ts";

export interface V4ImportSetup {
  client: TastikClient;
  subscribe: () => void | Promise<void>;
}

const at = (day: number) => `2024-03-${String(day).padStart(2, "0")}T12:00:00.000Z`;

type V4List = V4ImportPayload["lists"][number];
type V4Item = V4List["items"][number];
type Defaulted = "notes" | "url" | "tag";
type ItemFields = V4Item extends infer Kind
  ? Kind extends V4Item
    ? Omit<Kind, Defaulted | "name" | "createdAt" | "updatedAt"> & Partial<Pick<Kind, Defaulted>>
    : never
  : never;

function item(name: string, day: number, fields: ItemFields): V4Item {
  return {
    name,
    notes: "",
    url: null,
    tag: null,
    createdAt: at(day),
    updatedAt: at(day),
    ...fields,
  };
}

function list(name: string, day: number, fields: Pick<V4List, "kind"> & Partial<V4List>): V4List {
  return {
    name,
    icon: "list",
    color: "stone",
    hideCheckboxes: false,
    showTotal: false,
    showCompleted: true,
    itemSort: { by: "manual", ascending: true },
    tags: [],
    items: [],
    createdAt: at(day),
    updatedAt: at(day + 1),
    ...fields,
  };
}

export const v4Seed = {
  lists: [
    list("Groceries", 1, {
      kind: "stepper",
      icon: "cart",
      color: "green",
      tags: ["Dairy", "dairy", "Fruit"],
      items: [
        item("Milk", 1, { kind: "stepper", done: false, count: -2, step: 1, tag: "DAIRY" }),
        item("Apples", 2, { kind: "stepper", done: true, count: 3.5, step: 0.5, tag: "Fruit" }),
        item("Bread", 3, { kind: "stepper", done: false, count: -0.5, step: 1, tag: "Bakery" }),
      ],
    }),
    list("Trip costs", 5, {
      kind: "calculator",
      icon: "plane",
      color: "sky",
      hideCheckboxes: true,
      showTotal: true,
      items: [
        item("Hotel", 5, {
          kind: "calculator",
          done: false,
          amount: 420,
          notes: "Two nights",
          url: "https://example.com/booking",
        }),
        item("Refund", 6, { kind: "calculator", done: true, amount: -12 }),
      ],
    }),
    list("Side project", 8, {
      kind: "kanban",
      items: [
        item("Design", 8, { kind: "kanban", stage: "doing" }),
        item("Ship", 9, { kind: "kanban", stage: "todo" }),
      ],
    }),
    list("Weekend", 12, {
      kind: "multi",
      showCompleted: false,
      itemSort: { by: "name", ascending: false },
      tags: ["Bags"],
      items: [
        item("Passport", 12, { kind: "simple", done: true, tag: "bags" }),
        item("Socks", 13, { kind: "stepper", done: false, count: -1, step: 2 }),
        item("Taxi", 14, { kind: "calculator", done: false, amount: 18.5 }),
        item("Visa", 15, { kind: "kanban", stage: "done" }),
      ],
    }),
  ],
} satisfies V4ImportPayload;

export function testV4Import(
  name: string,
  signedInWithoutSubscription: (sources: TastikClientSources) => Promise<V4ImportSetup>,
) {
  describe(name, () => {
    const start = "2026-01-01T00:00:00.000Z";
    let setup: V4ImportSetup;
    let client: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      setup = await signedInWithoutSubscription({
        limits: testLimits,
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      client = setup.client;
    });

    const receipt = {
      importedAt: start,
      listsCount: 4,
      itemsCount: 11,
      tagsCount: 3,
      clampedStepperCount: 3,
    };

    test("brings in every list, tag and item before subscribing, with negative counts at 0", async () => {
      expect(await client.v4ImportReceipt()).toBeNull();
      expect(await client.importV4Data(v4Seed)).toEqual({ ...receipt, alreadyImported: false });
      expect(await client.v4ImportReceipt()).toEqual(receipt);

      const lists = await client.listLists();
      expect(lists.map((entry) => [entry.name, entry.itemCount, entry.doneCount])).toEqual([
        ["Weekend", 4, 2],
        ["Side project", 2, 0],
        ["Trip costs", 2, 1],
        ["Groceries", 3, 1],
      ]);
      const [weekend, project, trip, groceries] = await Promise.all(
        lists.map((entry) => client.getList(entry.id)),
      );

      expect(groceries).toMatchObject({
        kind: "stepper",
        icon: "cart",
        color: "green",
        role: "owner",
        createdAt: at(1),
        updatedAt: at(2),
        preferences: { showCompleted: true, itemSort: { by: "manual", ascending: true } },
      });
      expect(groceries!.tags.map((tag) => tag.name)).toEqual(["Dairy", "Fruit"]);
      const tagName = (tagId: string | null) =>
        groceries!.tags.find((tag) => tag.id === tagId)?.name ?? null;
      expect(
        groceries!.items.map((entry) => [
          entry.name,
          entry.kind === "stepper" && [entry.count, entry.step, entry.done],
          tagName(entry.tagId),
        ]),
      ).toEqual([
        ["Milk", [0, 1, false], "Dairy"],
        ["Apples", [3.5, 0.5, true], "Fruit"],
        ["Bread", [0, 1, false], null],
      ]);

      expect(trip).toMatchObject({ kind: "calculator", hideCheckboxes: true, showTotal: true });
      expect(trip!.items).toMatchObject([
        {
          name: "Hotel",
          amount: 420,
          done: false,
          notes: "Two nights",
          url: "https://example.com/booking",
          createdAt: at(5),
          version: 1,
        },
        { name: "Refund", amount: -12, done: true },
      ]);
      expect(project!.items).toMatchObject([
        { name: "Design", kind: "kanban", stage: "doing" },
        { name: "Ship", kind: "kanban", stage: "todo" },
      ]);
      expect(weekend!.preferences).toEqual({
        showCompleted: false,
        itemSort: { by: "name", ascending: false },
      });
      expect(weekend!.items).toMatchObject([
        { name: "Passport", kind: "simple", done: true, tagId: weekend!.tags[0]!.id },
        { name: "Socks", kind: "stepper", count: 0, step: 2 },
        { name: "Taxi", kind: "calculator", amount: 18.5 },
        { name: "Visa", kind: "kanban", stage: "done" },
      ]);

      const ids = [weekend, project, trip, groceries].flatMap((detail) => [
        detail!.id,
        ...detail!.tags.map((tag) => tag.id),
        ...detail!.items.map((entry) => entry.id),
      ]);
      expect(new Set(ids).size).toBe(4 + 3 + 11);
    });

    test("a second try adds nothing and answers the first receipt", async () => {
      await client.importV4Data(v4Seed);
      const before = await client.listLists();
      const other = { lists: [list("Another", 20, { kind: "simple" })] } satisfies V4ImportPayload;
      expect(await client.importV4Data(other)).toEqual({ ...receipt, alreadyImported: true });
      expect(await client.importV4Data(v4Seed)).toEqual({ ...receipt, alreadyImported: true });
      expect(await client.listLists()).toEqual(before);
    });

    test("imported lists read without a subscription, and changing them asks for one", async () => {
      await client.importV4Data(v4Seed);
      const [weekend] = await client.listLists();
      const detail = await client.getList(weekend!.id);
      const passport = detail.items[0]!;
      for (const change of [
        () => client.updateList(detail.id, { name: "Packed" }),
        () => client.createItem(detail.id, { id: client.newId(), name: "Hat" }),
        () => client.updateItem(detail.id, passport.id, { done: false }),
        () => client.deleteList(detail.id),
      ]) {
        await rejectsWith(change(), 402, "subscription_required");
      }
      await setup.subscribe();
      await client.updateItem(detail.id, passport.id, { done: false });
      expect((await client.getList(detail.id)).items[0]).toMatchObject({ done: false });
    });

    test("an import past the list limit adds nothing and stays on offer", async () => {
      await setup.subscribe();
      for (const name of ["Packing", "Chores"]) {
        await client.createList({ id: client.newId(), name, kind: "simple" });
      }
      expect(testLimits.listsPerAccount).toBe(5);
      await rejectsWith(client.importV4Data(v4Seed), 409, "list_limit_reached");
      expect(await client.v4ImportReceipt()).toBeNull();
      expect(await client.listLists()).toHaveLength(2);
    });

    test("refuses an item whose kind doesn't belong in its list", async () => {
      const mixed = {
        lists: [
          list("Groceries", 1, {
            kind: "simple",
            items: [item("Eggs", 1, { kind: "stepper", done: false, count: 12, step: 1 })],
          }),
        ],
      } satisfies V4ImportPayload;
      await rejectsWith(client.importV4Data(mixed), 400, "invalid_input");
      expect(await client.v4ImportReceipt()).toBeNull();
    });

    test("asks for a sign-in", async () => {
      await client.signOut();
      await rejectsWith(client.v4ImportReceipt(), 401, "not_signed_in");
      await rejectsWith(client.importV4Data(v4Seed), 401, "not_signed_in");
    });
  });
}

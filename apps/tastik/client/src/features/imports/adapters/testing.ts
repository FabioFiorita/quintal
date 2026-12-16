import type { V4ImportPayload } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "../../lists/adapters/local.ts";
import { rejectsWith, testLimits } from "../../lists/adapters/testing.ts";

import { at, item, list, v4Seed } from "./fixtures.ts";
export { v4Seed };

export interface V4ImportSetup {
  client: TastikClient;
  subscribe: () => void | Promise<void>;
}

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
        limits: { ...testLimits, itemsPerList: 150, tagsPerList: 10 },
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      client = setup.client;
    });

    function needsSubscription(change: Promise<unknown>) {
      return rejectsWith(change, 402, "subscription_required");
    }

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

    test("an empty import doesn't unlock free lists", async () => {
      expect(await client.v4ActiveLists()).toBeNull();
      await client.importV4Data({ lists: [] });
      expect(await client.v4ActiveLists()).toBeNull();
      await needsSubscription(client.setV4ActiveLists({ listIds: [] }));
      await needsSubscription(
        client.createList({ id: client.newId(), name: "Packing", kind: "simple" }),
      );
    });

    test("switching the editable lists preserves the others and survives an import retry", async () => {
      const payload = {
        lists: [
          list("Archive", 1, { kind: "simple", archived: true }),
          list("Shopping", 2, { kind: "stepper" }),
          list("Packing", 3, { kind: "simple" }),
          list("Clothes", 4, { kind: "simple" }),
          list("Projects", 5, { kind: "simple" }),
        ],
      };
      await client.importV4Data(payload);
      const [projects, clothes, packing, shopping, archive] = await client.listLists();
      await rejectsWith(
        client.setV4ActiveLists({
          listIds: [shopping!.id, packing!.id, clothes!.id, projects!.id],
        }),
        400,
        "invalid_input",
      );
      expect(await client.v4ActiveLists()).toEqual({
        listIds: [shopping!.id, packing!.id, clothes!.id],
      });
      await needsSubscription(client.updateList(projects!.id, { name: "Work" }));
      await needsSubscription(
        client.createList({ id: client.newId(), name: "Extra", kind: "simple" }),
      );
      const chosen = { listIds: [projects!.id, archive!.id] };
      expect(await client.setV4ActiveLists(chosen)).toEqual(chosen);
      await client.importV4Data(payload);
      expect(await client.v4ActiveLists()).toEqual(chosen);
      await client.updateList(projects!.id, { name: "Work" });
      await needsSubscription(client.deleteList(packing!.id));
      expect((await client.getList(packing!.id)).name).toBe("Packing");
      await client.deleteList(archive!.id);
      const added = await client.createList({ id: client.newId(), name: "Home", kind: "stepper" });
      expect(await client.v4ActiveLists()).toEqual({ listIds: [projects!.id, added.id] });
      await setup.subscribe();
      await client.updateList(added.id, { kind: "calculator" });
      expect(await client.v4ActiveLists()).toEqual({ listIds: [projects!.id] });
    });

    test("checked items count across active lists and removing them makes room", async () => {
      await client.importV4Data({
        lists: [
          list("Packing", 1, {
            kind: "simple",
            items: Array.from({ length: 101 }, (_, index) =>
              item(String(index), 1, { kind: "simple", done: index < 2 }),
            ),
          }),
          list("Home", 2, { kind: "simple" }),
        ],
      });
      const [home, packing] = await client.listLists();
      const first = (await client.getList(packing!.id)).items[0]!;
      await needsSubscription(client.updateItem(packing!.id, first.id, { done: false }));
      await client.bulkItems(packing!.id, { action: "deleteCompleted" });
      const input = { id: client.newId(), name: "Milk", done: true };
      const added = await client.createItem(home!.id, input);
      expect(await client.createItem(home!.id, input)).toEqual(added);
      await needsSubscription(client.duplicateItem(home!.id, added.id, { id: client.newId() }));
      await needsSubscription(client.createItem(packing!.id, { id: client.newId(), name: "Bag" }));
      await client.updateItem(home!.id, added.id, { done: false });
      await client.setV4ActiveLists({ listIds: [home!.id] });
      await client.duplicateItem(home!.id, added.id, { id: client.newId() });
      expect((await client.getList(packing!.id)).items).toHaveLength(99);
    });

    test("too many tags only restrict their own list until the owner removes some", async () => {
      await client.importV4Data({
        lists: [
          list("Packing", 1, { kind: "simple", tags: ["A", "B", "C", "D"] }),
          list("Home", 2, { kind: "simple" }),
        ],
      });
      const [home, packing] = await client.listLists();
      await client.createTag(home!.id, { id: client.newId(), name: "Kitchen" });
      const tags = (await client.getList(packing!.id)).tags;
      expect(tags).toHaveLength(4);
      await needsSubscription(client.renameTag(packing!.id, tags[0]!.id, { name: "New" }));
      await client.deleteTag(packing!.id, tags[0]!.id);
      await needsSubscription(client.createTag(packing!.id, { id: client.newId(), name: "New" }));
      await client.renameTag(packing!.id, tags[1]!.id, { name: "New" });
    });

    test("free lists keep imported icons and colors but changing either needs a subscription", async () => {
      await client.importV4Data(v4Seed);
      const groceries = (await client.listLists()).find((entry) => entry.kind === "stepper")!;
      const renamed = { name: "Market", icon: "cart", color: "green" } as const;
      expect(await client.updateList(groceries.id, renamed)).toMatchObject(renamed);
      const home = { id: client.newId(), name: "Home", kind: "simple" } as const;
      for (const change of [{ icon: "plane" }, { color: "sky" }] as const) {
        await needsSubscription(client.createList({ ...home, ...change }));
        await needsSubscription(client.updateList(groceries.id, change));
      }
      expect(await client.getList(groceries.id)).toMatchObject(renamed);
      await client.createList({ ...home, icon: "list", color: "stone" });
      await setup.subscribe();
      expect(await client.updateList(home.id, { icon: "plane", color: "sky" })).toMatchObject({
        icon: "plane",
        color: "sky",
      });
    });

    test("an importer can keep using a Stepper without unlocking paid features", async () => {
      await client.importV4Data(v4Seed);
      const groceries = (await client.listLists()).find((entry) => entry.kind === "stepper")!;
      const milk = (await client.getList(groceries.id)).items[0]!;
      expect(await client.updateItem(groceries.id, milk.id, { count: 2 })).toMatchObject({
        count: 2,
      });
      expect(await client.v4ActiveLists()).toEqual({ listIds: [groceries.id] });
      for (const change of [
        () => client.updateList(groceries.id, { kind: "multi" }),
        () => client.createList({ id: client.newId(), name: "Trip", kind: "calculator" }),
        () => client.smartAddItems(groceries.id, { note: "milk and eggs" }),
        () => client.invite(groceries.id, { email: "friend@example.com" }),
        () =>
          client.addAttachment(groceries.id, milk.id, {
            id: client.newId(),
            name: "note.txt",
            file: new Blob(["milk"], { type: "text/plain" }),
          }),
      ]) {
        await needsSubscription(change());
      }
    });

    test("imported premium lists read without a subscription, and changing them asks for one", async () => {
      await client.importV4Data(v4Seed);
      const [weekend] = await client.listLists();
      const detail = await client.getList(weekend!.id);
      await rejectsWith(client.setV4ActiveLists({ listIds: [detail.id] }), 400, "invalid_input");
      const passport = detail.items[0]!;
      for (const change of [
        () => client.updateList(detail.id, { name: "Packed" }),
        () => client.createItem(detail.id, { id: client.newId(), name: "Hat" }),
        () => client.updateItem(detail.id, passport.id, { done: false }),
        () => client.deleteList(detail.id),
      ]) {
        await needsSubscription(change());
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
      await rejectsWith(client.v4ActiveLists(), 401, "not_signed_in");
      await rejectsWith(client.setV4ActiveLists({ listIds: [] }), 401, "not_signed_in");
      await rejectsWith(client.v4ImportReceipt(), 401, "not_signed_in");
      await rejectsWith(client.importV4Data(v4Seed), 401, "not_signed_in");
    });
  });
}

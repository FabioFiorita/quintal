import type { WidgetSnapshot } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { item, list } from "../../imports/adapters/fixtures.ts";
import type { TastikClientSources } from "../../lists/adapters/local.ts";
import type { SharingPeople } from "../../lists/adapters/sharing-testing.ts";
import { testLimits } from "../../lists/adapters/testing.ts";

export type WidgetPeople = Pick<SharingPeople, "person" | "lapse">;

export function testWidgetSnapshot(
  name: string,
  freshPeople: (sources: TastikClientSources) => WidgetPeople | Promise<WidgetPeople>,
) {
  describe(name, () => {
    let people: WidgetPeople;
    let ana: TastikClient;
    let now: number;

    beforeEach(async () => {
      let sequence = 0;
      now = Date.parse("2026-01-01T00:00:00.000Z");
      people = await freshPeople({
        limits: { ...testLimits, listsPerAccount: 10, itemsPerList: 50 },
        now: () => new Date(now).toISOString(),
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      ana = await people.person("ana@example.com", "Ana");
    });

    const namesOf = ({ lists }: WidgetSnapshot, listId: string) =>
      lists.find((entry) => entry.id === listId)?.items.map((entry) => entry.name);

    async function add(
      listId: string,
      fields: Omit<Parameters<TastikClient["createItem"]>[1], "id">,
    ) {
      now += 1000;
      return ana.createItem(listId, { id: ana.newId(), ...fields });
    }

    test("WGT-1: the widget gets each list's first items with what their buttons change, the list changed last first", async () => {
      expect(await ana.widgetSnapshot()).toEqual({ lists: [] });
      const trip = await ana.createList({
        id: ana.newId(),
        name: "Trip",
        kind: "multi",
        icon: "plane",
        color: "sky",
        hideCheckboxes: true,
        showTotal: true,
      });
      const groceries = await ana.createList({
        id: ana.newId(),
        name: "Groceries",
        kind: "simple",
      });
      const passport = await add(trip.id, { name: "Passport", kind: "simple", done: true });
      const socks = await add(trip.id, { name: "Socks", kind: "stepper", count: 3, step: 0.5 });
      const hotel = await add(trip.id, {
        name: "Hotel",
        kind: "calculator",
        count: 2,
        amount: 210.25,
      });
      await add(trip.id, { name: "Taxi", kind: "calculator", amount: 30, done: true });
      const visa = await add(trip.id, { name: "Visa", kind: "kanban", stage: "doing" });

      const { lists } = await ana.widgetSnapshot();
      expect(lists.map((entry) => entry.id)).toEqual([trip.id, groceries.id]);
      expect(lists[1]).toMatchObject({ total: null, itemCount: 0, doneCount: 0, items: [] });
      expect(lists[0]).toEqual({
        id: trip.id,
        name: "Trip",
        kind: "multi",
        icon: "plane",
        color: "sky",
        hideCheckboxes: true,
        total: 420.5,
        itemCount: 5,
        doneCount: 2,
        readOnly: false,
        items: [
          { id: passport.id, name: "Passport", kind: "simple", done: true },
          { id: socks.id, name: "Socks", kind: "stepper", done: false, count: 3, step: 0.5 },
          { id: hotel.id, name: "Hotel", kind: "calculator", done: false, amount: 420.5 },
          expect.objectContaining({ name: "Taxi", amount: 30, done: true }),
          { id: visa.id, name: "Visa", kind: "kanban", stage: "doing" },
        ],
      });
    });

    test("WGT-1: the widget keeps the order and completed filter the person chose, and a board's cards by stage", async () => {
      const packing = await ana.createList({ id: ana.newId(), name: "Packing", kind: "simple" });
      await add(packing.id, { name: "Socks" });
      await add(packing.id, { name: "Charger", done: true });
      await add(packing.id, { name: "Book" });
      const board = await ana.createList({ id: ana.newId(), name: "Work", kind: "kanban" });
      await add(board.id, { name: "Shipped", stage: "done" });
      await add(board.id, { name: "Write", stage: "todo" });
      await add(board.id, { name: "Review", stage: "doing" });
      await add(board.id, { name: "Plan", stage: "todo" });

      const before = await ana.widgetSnapshot();
      expect(namesOf(before, packing.id)).toEqual(["Socks", "Charger", "Book"]);
      expect(namesOf(before, board.id)).toEqual(["Write", "Plan", "Review", "Shipped"]);

      await ana.updateListPreferences(packing.id, {
        showCompleted: false,
        itemSort: { by: "name", ascending: true },
      });
      await ana.updateListPreferences(board.id, {
        showCompleted: false,
        itemSort: { by: "name", ascending: false },
      });
      const after = await ana.widgetSnapshot();
      expect(namesOf(after, packing.id)).toEqual(["Book", "Socks"]);
      expect(namesOf(after, board.id)).toEqual(["Write", "Plan", "Review"]);
      expect(after.lists.find((entry) => entry.id === packing.id)).toMatchObject({
        itemCount: 3,
        doneCount: 1,
      });
    });

    test("WGT-1: a long list sends only the rows a widget can show, with its whole count", async () => {
      const long = await ana.createList({ id: ana.newId(), name: "Long", kind: "simple" });
      for (let index = 1; index <= 18; index += 1) await add(long.id, { name: `Item ${index}` });
      const [shown] = (await ana.widgetSnapshot()).lists;
      expect(shown?.items.map((entry) => entry.name)).toEqual(
        Array.from({ length: 16 }, (_, index) => `Item ${index + 1}`),
      );
      expect(shown?.itemCount).toBe(18);
    });

    test("WGT-1: lists whose owner's plan ended are read-only, except the ones still free to edit", async () => {
      const bea = await people.person("bea@example.com", "Bea");
      await ana.importV4Data({
        lists: [
          list("Groceries", 1, {
            kind: "simple",
            items: [item("Milk", 1, { kind: "simple", done: false })],
          }),
          list("Trip costs", 2, { kind: "calculator" }),
        ],
      });
      const shared = await bea.createList({ id: bea.newId(), name: "Party", kind: "simple" });
      const invitation = await bea.invite(shared.id, { email: "ana@example.com" });
      await ana.acceptInvitation(invitation.id);
      const readOnly = async (person: TastikClient) =>
        Object.fromEntries(
          (await person.widgetSnapshot()).lists.map((entry) => [entry.name, entry.readOnly]),
        );
      expect(await readOnly(ana)).toEqual({ Groceries: false, "Trip costs": false, Party: false });

      await people.lapse(ana, [bea]);
      expect(await readOnly(ana)).toEqual({ Groceries: false, "Trip costs": true, Party: false });

      await people.lapse(bea, []);
      expect(await readOnly(ana)).toMatchObject({ Party: true });
    });

    test("WGT-1: a signed-out widget is asked to sign in", async () => {
      await ana.signOut();
      await expect(ana.widgetSnapshot()).rejects.toMatchObject({
        status: 401,
        body: { error: "not_signed_in" },
      });
    });
  });
}

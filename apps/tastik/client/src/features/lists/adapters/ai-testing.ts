import { limits, type SmartAddDraft } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "./local.ts";
import { watch, type SharingPeople } from "./sharing-testing.ts";
import { rejectsWith, testLimits } from "./testing.ts";

export interface AiModelControls {
  answer(...outputs: unknown[]): void;
  breakDown(): void;
  repair(): void;
}

export interface SmartListsSetup extends Pick<SharingPeople, "person" | "lapse"> {
  model: AiModelControls;
}

function draft(fields: Partial<SmartAddDraft> & Pick<SmartAddDraft, "name">): SmartAddDraft {
  return {
    kind: null,
    count: null,
    amount: null,
    stage: null,
    notes: null,
    url: null,
    tag: null,
    ...fields,
  };
}

export function testSmartLists(
  name: string,
  freshSetup: (sources: TastikClientSources) => SmartListsSetup | Promise<SmartListsSetup>,
) {
  describe(name, () => {
    const start = "2026-01-15T10:00:00.000Z";
    const nextMonth = "2026-02-01T00:00:00.000Z";
    let setup: SmartListsSetup;
    let ana: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      setup = await freshSetup({
        limits: { ...testLimits, itemsPerList: 20, aiRequestsPerMonth: 2 },
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      ana = await setup.person("ana@example.com", "Ana");
    });

    test("preview proposes typed rows without writing and saves a retried correction once", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Market", kind: "multi" });
      const tag = await ana.createTag(list.id, { id: ana.newId(), name: "Food" });
      setup.model.answer({
        items: [
          draft({ name: "Milk", count: 2, tag: "Food" }),
          draft({ name: "Coffee", amount: 3.5 }),
        ],
      });
      const result = await ana.previewItems(list.id, { note: "milk and coffee" });
      expect(result.items).toMatchObject([
        { name: "Milk", count: 2, tagId: tag.id, kind: "stepper" },
        { name: "Coffee", amount: 3.5, kind: "calculator" },
      ]);
      expect((await ana.getList(list.id)).items).toEqual([]);
      const changed = { ...result.items[0]!, id: ana.newId(), count: 4 };
      await ana.createItem(list.id, changed);
      await ana.createItem(list.id, changed);
      expect((await ana.getList(list.id)).items).toMatchObject([
        { name: "Milk", count: 4, tagId: tag.id },
      ]);
    });

    test("Smart Add turns a messy note into typed items with their values", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "multi" });
      await ana.createItem(list.id, { id: ana.newId(), name: "Bread" });
      setup.model.answer({
        items: [
          draft({ name: "Milk" }),
          draft({ name: "Eggs", count: 12 }),
          draft({ name: "Coffee", kind: "calculator", amount: 8.9 }),
        ],
      });
      const added = await ana.smartAddItems(list.id, { note: "milk, a dozen eggs, coffee 8.90" });
      expect(added.fallback).toBe(false);
      expect(added.items).toEqual([
        expect.objectContaining({ name: "Milk", kind: "simple", done: false }),
        expect.objectContaining({ name: "Eggs", kind: "stepper", count: 12, step: 1 }),
        expect.objectContaining({ name: "Coffee", kind: "calculator", amount: 8.9 }),
      ]);
      const detail = await ana.getList(list.id);
      expect(detail.items.map((item) => item.name)).toEqual(["Bread", "Milk", "Eggs", "Coffee"]);
      expect(detail.items.slice(1)).toEqual(added.items);
      expect(detail.itemCount).toBe(4);
    });

    test("Smart Add gives every item the list's kind and keeps only the values that kind holds", async () => {
      const list = await ana.createList({
        id: ana.newId(),
        name: "Trip costs",
        kind: "calculator",
      });
      setup.model.answer({
        items: [
          draft({ name: "Coffee", kind: "stepper", count: 3, amount: 8.9 }),
          draft({ name: "Refund", amount: -24 }),
          draft({ name: "Snacks", stage: "doing" }),
        ],
      });
      const added = await ana.smartAddItems(list.id, {
        note: "3 coffees at 8.90 each, refund 24, snacks",
      });
      expect(added.items).toEqual([
        expect.objectContaining({ name: "Coffee", kind: "calculator", count: 3, amount: 8.9 }),
        expect.objectContaining({ name: "Refund", kind: "calculator", count: 1, amount: -24 }),
        expect.objectContaining({ name: "Snacks", kind: "calculator", count: 1, amount: 0 }),
      ]);
      expect(added.items.every((item) => !("step" in item) && !("stage" in item))).toBe(true);
    });

    test("Smart Add turns a long note into a short name with the details in notes, its link and the list's tag", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "House", kind: "simple" });
      const repairs = await ana.createTag(list.id, { id: ana.newId(), name: "Repairs" });
      const note =
        "Call the plumber about the kitchen sink leaking under the cabinet, ask for Marcos, he fixed it last year and charges by the hour https://plumber.example.com/marcos and buy bread";
      setup.model.answer({
        items: [
          draft({
            name: "Call the plumber",
            notes:
              "  Kitchen sink leaking under the cabinet. Ask for Marcos, he fixed it last year and charges by the hour.  ",
            url: "https://plumber.example.com/marcos",
            tag: "repairs",
          }),
          draft({ name: "Bread", url: "not a link", tag: "Groceries" }),
        ],
      });
      const added = await ana.smartAddItems(list.id, { note });
      expect(added.fallback).toBe(false);
      expect(added.items).toEqual([
        expect.objectContaining({
          name: "Call the plumber",
          notes:
            "Kitchen sink leaking under the cabinet. Ask for Marcos, he fixed it last year and charges by the hour.",
          url: "https://plumber.example.com/marcos",
          tagId: repairs.id,
        }),
        expect.objectContaining({ name: "Bread", notes: "", url: null, tagId: null }),
      ]);
      expect((await ana.getList(list.id)).items).toEqual(added.items);
    });

    test("an answer with more items than Smart Add adds at once keeps the first ones and says it was cut", async () => {
      let roomyIds = 0;
      const roomy = await freshSetup({
        limits: { ...testLimits, itemsPerList: 200, aiRequestsPerMonth: 2 },
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++roomyIds).padStart(12, "0")}`,
      });
      const bia = await roomy.person("bia@example.com", "Bia");
      const list = await bia.createList({ id: bia.newId(), name: "Moving", kind: "simple" });
      const things = (count: number) =>
        Array.from({ length: count }, (_, index) => draft({ name: `Thing ${index + 1}` }));
      roomy.model.answer(
        { items: things(limits.smartAddItems + 1) },
        { items: things(limits.smartAddItems) },
      );
      const over = await bia.smartAddItems(list.id, { note: "a long brain dump" });
      expect(over.cut).toBe(true);
      expect(over.fallback).toBe(false);
      expect(over.items).toHaveLength(limits.smartAddItems);
      expect(over.items.at(-1)?.name).toBe(`Thing ${limits.smartAddItems}`);
      const exact = await bia.smartAddItems(list.id, { note: "another long brain dump" });
      expect(exact.cut).toBe(false);
      expect(exact.items).toHaveLength(limits.smartAddItems);
      expect((await bia.getList(list.id)).items).toHaveLength(2 * limits.smartAddItems);
    });

    test("when the model fails, Smart Add keeps the note as one plain item", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "stepper" });
      setup.model.breakDown();
      const added = await ana.smartAddItems(list.id, { note: "  milk,   a dozen eggs " });
      expect(added).toEqual({
        fallback: true,
        cut: false,
        items: [expect.objectContaining({ name: "milk, a dozen eggs", kind: "stepper", count: 1 })],
      });
      expect((await ana.getList(list.id)).items).toEqual(added.items);
    });

    test("an answer that doesn't fit, or no items at all, also becomes one plain item", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Board", kind: "kanban" });
      setup.model.answer(
        { items: [draft({ name: "Milk", count: "twelve" as never })] },
        { items: [] },
      );
      const first = await ana.smartAddItems(list.id, { note: "milk" });
      const second = await ana.smartAddItems(list.id, { note: "paint the fence" });
      expect([first, second]).toEqual([
        {
          fallback: true,
          cut: false,
          items: [expect.objectContaining({ name: "milk", stage: "todo" })],
        },
        {
          fallback: true,
          cut: false,
          items: [expect.objectContaining({ name: "paint the fence", stage: "todo" })],
        },
      ]);
    });

    test("a note longer than an item name keeps the full note in the item's notes", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Ideas", kind: "simple" });
      setup.model.breakDown();
      const note = `${"lemons, ".repeat(20)}and limes`;
      const { items } = await ana.smartAddItems(list.id, { note });
      expect(items[0]?.name).toHaveLength(120);
      expect(items[0]?.name.endsWith("…")).toBe(true);
      expect(items[0]?.notes).toBe(note);
    });

    test("past the monthly cap, Smart Add and Describe a list answer ai_limit_reached with the reset date", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      setup.model.breakDown();
      await ana.smartAddItems(list.id, { note: "Lemons" });
      setup.model.repair();
      setup.model.answer(
        { items: [draft({ name: "Milk" })] },
        { items: [draft({ name: "Eggs" })] },
        { items: [draft({ name: "Coffee" })] },
      );
      await ana.smartAddItems(list.id, { note: "milk" });
      await ana.smartAddItems(list.id, { note: "eggs" });
      const refused = ana.smartAddItems(list.id, { note: "coffee" });
      await rejectsWith(refused, 429, "ai_limit_reached");
      await expect(refused).rejects.toMatchObject({ body: { resetsAt: nextMonth } });
      await rejectsWith(
        ana.chatList({ message: "Packing for a beach weekend" }),
        429,
        "ai_limit_reached",
      );
      expect((await ana.getList(list.id)).items.map((item) => item.name)).toEqual([
        "Lemons",
        "Milk",
        "Eggs",
      ]);
      expect(await ana.listLists()).toHaveLength(1);
      const bea = await setup.person("bea@example.com", "Bea");
      const beas = await bea.createList({ id: bea.newId(), name: "Market", kind: "simple" });
      expect(await bea.smartAddItems(beas.id, { note: "coffee" })).toMatchObject({
        fallback: false,
        items: [expect.objectContaining({ name: "Coffee" })],
      });
    });

    test("a full list refuses Smart Add before it uses a request", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      for (const name of ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]) {
        await ana.createItem(list.id, { id: ana.newId(), name });
        await ana.createItem(list.id, { id: ana.newId(), name: `${name}2` });
      }
      setup.model.answer({ items: [draft({ name: "Milk" })] });
      await rejectsWith(ana.smartAddItems(list.id, { note: "milk" }), 409, "item_limit_reached");
      await rejectsWith(
        ana.smartAddItems("00000000-0000-4000-8000-999999999999", { note: "milk" }),
        404,
        "list_not_found",
      );
      setup.model.answer(
        { items: [draft({ name: "Eggs" })] },
        { items: [draft({ name: "Bread" })] },
      );
      const other = await ana.createList({ id: ana.newId(), name: "Market", kind: "simple" });
      const added = [
        await ana.smartAddItems(other.id, { note: "milk" }),
        await ana.smartAddItems(other.id, { note: "eggs" }),
      ];
      expect(added.map((result) => result.fallback)).toEqual([false, false]);
    });

    test("a lapsed subscriber can't use Smart Add or the list chat", async () => {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      await setup.lapse(ana, []);
      setup.model.answer({ items: [draft({ name: "Milk" })] });
      await rejectsWith(ana.previewItems(list.id, { note: "milk" }), 402, "subscription_required");
      await rejectsWith(ana.smartAddItems(list.id, { note: "milk" }), 402, "subscription_required");
      await rejectsWith(
        ana.chatList({ message: "Packing for a beach weekend" }),
        402,
        "subscription_required",
      );
      expect((await ana.getList(list.id)).items).toEqual([]);
      expect(await ana.listLists()).toHaveLength(1);
    });

    test("an editor without a subscription can't use Smart Add on a shared list, because AI requests are their own", async () => {
      const bea = await setup.person("bea@example.com", "Bea");
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      await bea.acceptInvitation(invitation.id);
      await setup.lapse(bea, [ana]);
      setup.model.answer({ items: [draft({ name: "Milk" })] });
      await rejectsWith(bea.previewItems(list.id, { note: "milk" }), 402, "subscription_required");
      await rejectsWith(bea.smartAddItems(list.id, { note: "milk" }), 402, "subscription_required");
      expect((await ana.getList(list.id)).items).toEqual([]);
    });

    test("a subscribed editor can't use Smart Add on a list whose owner's subscription lapsed", async () => {
      const bea = await setup.person("bea@example.com", "Bea");
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      await bea.acceptInvitation(invitation.id);
      await setup.lapse(ana, [bea]);
      setup.model.answer({ items: [draft({ name: "Milk" })] });
      await rejectsWith(
        bea.previewItems(list.id, { note: "milk" }),
        402,
        "owner_subscription_required",
      );
      await rejectsWith(
        bea.smartAddItems(list.id, { note: "milk" }),
        402,
        "owner_subscription_required",
      );
      expect((await bea.getList(list.id)).items).toEqual([]);
    });

    test("an editor of a shared list can Smart Add, and the owner's open list hears it", async () => {
      const bea = await setup.person("bea@example.com", "Bea");
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "stepper" });
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      await bea.acceptInvitation(invitation.id);
      const anas = watch(ana, list.id);
      await anas.until(1);
      setup.model.answer({ items: [draft({ name: "Eggs", count: 12 })] });
      const added = await bea.smartAddItems(list.id, { note: "a dozen eggs" });
      await anas.until(2);
      anas.stop();
      const session = await bea.session();
      expect(added.items).toEqual([
        expect.objectContaining({ name: "Eggs", count: 12, addedBy: session?.account.id }),
      ]);
      expect((await ana.getList(list.id)).items).toEqual(added.items);
    });

    test("the list chat answers the whole list so far, and saves nothing", async () => {
      const list = {
        name: "Beach weekend",
        kind: "stepper" as const,
        icon: "luggage" as const,
        items: [
          { name: "Swimsuits", kind: null, count: 2, amount: null, stage: null },
          { name: "Sunscreen", kind: null, count: null, amount: null, stage: null },
        ],
      };
      setup.model.answer(
        {
          list,
          reply: "  Here is a start. How many days?  ",
          suggestions: ["Two days", "Two days", " ", "A week", "Just one", "Ten", "x".repeat(60)],
        },
        { list: null, reply: "I only help with lists.", suggestions: [] },
      );
      expect(await ana.chatList({ message: "Packing for a beach weekend" })).toEqual({
        list,
        reply: "Here is a start. How many days?",
        suggestions: ["Two days", "A week", "Just one"],
      });
      expect(await ana.chatList({ message: "What's the weather?", soFar: list })).toEqual({
        list: null,
        reply: "I only help with lists.",
        suggestions: [],
      });
      expect(await ana.listLists()).toEqual([]);
    });

    test("a list the chat put together is saved once, with its name, kind, icon and items", async () => {
      const id = ana.newId();
      const list = {
        id,
        name: "Beach weekend",
        kind: "stepper" as const,
        icon: "luggage" as const,
        items: [
          draft({ name: "Swimsuits", count: 2 }),
          draft({ name: "Sunscreen" }),
          draft({ name: "Towels", count: 3 }),
        ],
      };
      const created = await ana.createDraftedList(list);
      expect(created).toMatchObject({
        id,
        name: "Beach weekend",
        kind: "stepper",
        icon: "luggage",
        color: "stone",
        role: "owner",
        shared: false,
        itemCount: 3,
        doneCount: 0,
        createdAt: start,
        updatedAt: start,
      });
      expect(
        created.items.map((item) => [item.name, item.kind === "stepper" && item.count]),
      ).toEqual([
        ["Swimsuits", 2],
        ["Sunscreen", 1],
        ["Towels", 3],
      ]);
      expect(await ana.getList(id)).toEqual(created);
      expect(await ana.createDraftedList(list)).toEqual(created);
      expect(await ana.listLists()).toHaveLength(1);
    });

    test("a calculator list from the chat shows its total, and saving it needs a subscription", async () => {
      const costs = {
        name: "Barbecue",
        kind: "calculator" as const,
        icon: "utensils" as const,
        items: ["Meat", "Charcoal"].map((name, index) => draft({ name, amount: 10 * (index + 1) })),
      };
      const created = await ana.createDraftedList({ id: ana.newId(), ...costs });
      expect(created).toMatchObject({ kind: "calculator", showTotal: true });
      expect(created.items.map((item) => item.kind === "calculator" && item.amount)).toEqual([
        10, 20,
      ]);
      await setup.lapse(ana, []);
      await rejectsWith(
        ana.createDraftedList({ id: ana.newId(), ...costs }),
        402,
        "subscription_required",
      );
    });

    test("when the model fails or answers an empty list, the chat answers nothing", async () => {
      setup.model.breakDown();
      const message = "Packing for a beach weekend";
      await rejectsWith(ana.chatList({ message }), 503, "ai_failed");
      setup.model.repair();
      setup.model.answer({
        list: { name: "Beach weekend", kind: "simple", icon: "luggage", items: [] },
        reply: "Here it is.",
        suggestions: [],
      });
      await rejectsWith(ana.chatList({ message }), 503, "ai_failed");
    });
  });
}

import { aiAllowed } from "@quintal/ai/client/testing";
import { limits, savedChanges, undoingEdits, type CreateItem } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { SmartListsSetup } from "./ai-testing.ts";
import type { TastikClientSources } from "./client-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";
import { testLimits } from "./testing.ts";

const longName = "call Maria about the vet, she's at the new clinic on Main Street";
const longNotes = "about the vet, she's at the new clinic on Main Street";

export function testOrganize(
  name: string,
  freshSetup: (sources: TastikClientSources) => SmartListsSetup | Promise<SmartListsSetup>,
) {
  describe(name, () => {
    let setup: SmartListsSetup;
    let ana: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      setup = await freshSetup({
        limits: { ...testLimits, itemsPerList: 200, aiRequestsPerMonth: 3 },
        now: () => new Date(Date.UTC(2026, 0, 15, 10) + ++sequence * 1000).toISOString(),
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      ana = await setup.person("ana@example.com", "Ana");
    });

    async function listOf(
      kind: "simple" | "stepper" | "kanban" | "multi",
      items: readonly Omit<CreateItem, "id">[],
      tag?: string,
    ) {
      const { id } = await ana.createList({ id: ana.newId(), name: "House", kind });
      const tagId = tag && (await ana.createTag(id, { id: ana.newId(), name: tag })).id;
      const added = [];
      for (const item of items) {
        added.push(await ana.createItem(id, { id: ana.newId(), ...item }));
      }
      return { id, tagId, added, itemIds: added.map((item) => item.id) };
    }

    test("one item gets a short name, its details in the notes, its link and an existing tag, only when accepted", async () => {
      const list = await listOf(
        "stepper",
        [{ name: `${longName} https://vet.example.com`, notes: "Bring the card", count: 3 }],
        "Calls",
      );
      const before = await ana.getList(list.id);
      setup.model.answer({ items: [{ item: 1, title: "call Maria", tag: "calls" }] });
      const result = await ana.organizeItems(
        list.id,
        { scope: "item", itemId: list.itemIds[0]! },
        aiAllowed,
      );
      expect(result.unread).toBe(0);
      expect(await ana.getList(list.id)).toEqual(before);

      const edits = result.changes.map(({ edit }) => edit);
      const saved = await ana.bulkItems(list.id, { action: "edit", edits });
      expect(saved.items).toEqual([
        {
          ...before.items[0],
          name: "Call Maria",
          notes: `${longNotes}\n\nBring the card`,
          url: "https://vet.example.com",
          tagId: list.tagId,
          version: 2,
        },
      ]);
      expect(await ana.getList(list.id)).toEqual(saved);

      const kept = savedChanges(saved, result.changes);
      expect(kept).toEqual(result.changes);
      const undone = await ana.bulkItems(list.id, { action: "edit", edits: undoingEdits(kept) });
      expect(undone.items).toEqual([{ ...before.items[0], version: 3 }]);
    });

    test("an item keeps the tag the person chose", async () => {
      const list = await listOf("simple", [{ name: longName }], "Calls");
      const pets = await ana.createTag(list.id, { id: ana.newId(), name: "Pets" });
      const [item] = list.added;
      await ana.updateItem(list.id, item!.id, { tagId: pets.id, version: item!.version });
      setup.model.answer({ items: [{ item: 1, title: "call Maria", tag: "calls" }] });
      const { changes } = await ana.organizeItems(
        list.id,
        { scope: "item", itemId: item!.id },
        aiAllowed,
      );
      const edits = changes.map(({ edit }) => edit);
      const saved = await ana.bulkItems(list.id, { action: "edit", edits });
      expect(saved.items).toMatchObject([{ name: "Call Maria", tagId: pets.id }]);
    });

    test("a whole list skips finished items and ones that are already fine, without using a request", async () => {
      const list = await listOf("multi", [
        { name: `${longName} one`, done: true },
        { name: `${longName} two`, kind: "kanban", stage: "done" },
        { name: "Whole milk" },
      ]);
      setup.model.answer({ items: [{ item: 1, title: "call Maria", tag: null }] });
      const nothing = { changes: [], unread: 0 };
      for (let run = 0; run < 5; run++) {
        expect(
          await ana.organizeItems(list.id, { scope: "list", itemIds: list.itemIds }, aiAllowed),
        ).toEqual(nothing);
      }
      const chosen = await ana.organizeItems(
        list.id,
        { scope: "item", itemId: list.itemIds[1]! },
        aiAllowed,
      );
      expect(chosen.changes).toMatchObject([
        { edit: { id: list.itemIds[1], name: "Call Maria", notes: `${longNotes} two` } },
      ]);
    });

    test("a made-up title, tag or item number changes nothing", async () => {
      const list = await listOf("simple", [{ name: longName }], "Calls");
      setup.model.answer({
        items: [
          { item: 1, title: "Call Maria tomorrow", tag: "Pets" },
          { item: 2, title: "call Maria", tag: "Calls" },
          { item: 0, title: "call Maria", tag: "Calls" },
        ],
      });
      expect(
        await ana.organizeItems(list.id, { scope: "list", itemIds: list.itemIds }, aiAllowed),
      ).toEqual({
        changes: [],
        unread: 0,
      });
    });

    test("someone's newer edit wins over accepting and over undoing, while ticks and order stay", async () => {
      const list = await listOf("simple", [
        { name: `${longName} one` },
        { name: `${longName} two` },
        { name: `${longName} three` },
      ]);
      const bea = await setup.person("bea@example.com", "Bea");
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      await bea.acceptInvitation(invitation.id);
      const [first, second, third] = list.itemIds as [string, string, string];
      setup.model.answer({
        items: [1, 2, 3].map((item) => ({ item, title: "call Maria", tag: null })),
      });
      const { changes } = await ana.organizeItems(
        list.id,
        {
          scope: "list",
          itemIds: list.itemIds,
        },
        aiAllowed,
      );
      await bea.updateItem(list.id, first, { name: "Call João", version: 1 });
      await bea.updateItem(list.id, second, { done: true });
      await bea.moveItem(list.id, third, { before: first });
      const saved = await ana.bulkItems(list.id, {
        action: "edit",
        edits: changes.map(({ edit }) => edit),
      });
      expect(saved.items).toMatchObject([
        { id: third, name: "Call Maria", done: false },
        { id: first, name: "Call João", notes: "" },
        { id: second, name: "Call Maria", done: true },
      ]);
      const kept = savedChanges(saved, changes);
      expect(kept.map(({ edit }) => edit.id)).toEqual([second, third]);

      await bea.updateItem(list.id, third, { notes: "Ask about Rex", version: 2 });
      const undone = await ana.bulkItems(list.id, { action: "edit", edits: undoingEdits(kept) });
      expect(undone.items).toMatchObject([
        { id: third, name: "Call Maria", notes: "Ask about Rex" },
        { id: first, name: "Call João", notes: "" },
        { id: second, name: `${longName} two`, notes: "", done: true },
      ]);
    });

    test("a tag deleted before accepting is dropped, and another list's items are never touched", async () => {
      const list = await listOf("simple", [{ name: longName }], "Calls");
      const other = await listOf("simple", [{ name: "Bread" }]);
      setup.model.answer({ items: [{ item: 1, title: "call Maria", tag: "Calls" }] });
      const { changes } = await ana.organizeItems(
        list.id,
        {
          scope: "item",
          itemId: list.itemIds[0]!,
        },
        aiAllowed,
      );
      await ana.deleteTag(list.id, list.tagId!);
      const stranger = { id: other.itemIds[0]!, version: 1, name: "Stolen" };
      const saved = await ana.bulkItems(list.id, {
        action: "edit",
        edits: [...changes.map(({ edit }) => edit), stranger],
      });
      expect(saved.items).toMatchObject([{ name: "Call Maria", tagId: null }]);
      expect(savedChanges(saved, changes)).toEqual(changes);
      expect((await ana.getList(other.id)).items).toMatchObject([{ name: "Bread", version: 1 }]);
    });

    test("a long list uses one request per part, keeps the parts that worked and never starts what the month can't finish", async () => {
      const size = limits.organizedPerRequest;
      const list = await listOf(
        "simple",
        Array.from({ length: size + 1 }, (_, index) => ({ name: `${longName} ${index + 1}` })),
      );
      const whole = { scope: "list" as const, itemIds: list.itemIds };
      setup.model.answer(
        { items: [{ item: size, title: "call Maria", tag: null }] },
        { items: "nonsense" },
      );
      const half = await ana.organizeItems(list.id, whole, aiAllowed);
      expect(half).toMatchObject({
        unread: 1,
        changes: [{ edit: { id: list.itemIds[size - 1] } }],
      });

      setup.model.answer({ items: [] }, { items: [{ item: 1, title: "call Maria", tag: null }] });
      const both = await ana.organizeItems(list.id, whole, aiAllowed);
      expect(both).toMatchObject({ unread: 0, changes: [{ edit: { id: list.itemIds[size] } }] });

      setup.model.answer({ items: [] }, { items: [] });
      const refused = ana.organizeItems(list.id, whole, aiAllowed);
      await rejectsWith(refused, 429, "ai_limit_reached");
      await expect(refused).rejects.toMatchObject({
        body: { resetsAt: "2026-02-01T00:00:00.000Z" },
      });
    });

    test("it needs the person's own subscription, the owner's, and access to the list", async () => {
      const bea = await setup.person("bea@example.com", "Bea");
      const list = await listOf("simple", [{ name: longName }]);
      const whole = { scope: "list" as const, itemIds: list.itemIds };
      await rejectsWith(bea.organizeItems(list.id, whole, aiAllowed), 404, "list_not_found");
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      await bea.acceptInvitation(invitation.id);
      await setup.lapse(ana, [bea]);
      await rejectsWith(
        bea.organizeItems(list.id, whole, aiAllowed),
        402,
        "owner_subscription_required",
      );
      await rejectsWith(ana.organizeItems(list.id, whole, aiAllowed), 402, "subscription_required");
    });
  });
}

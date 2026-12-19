import { limits, type ApiErrorCode, type ListKind } from "@tastik/contracts";
import { onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../errors.ts";
import { sessionQueryOptions } from "../../account/session.ts";
import { keepOffline } from "../../offline/persist.ts";
import { createTastikQueryClient } from "../../offline/query-client.ts";
import { memoryOfflineStorage } from "../../offline/testing.ts";
import { createItemMutationOptions } from "../create-item.ts";
import { listQueryOptions } from "../list.ts";
import { listsQueryOptions } from "../lists.ts";
import { updateItemMutationOptions } from "../update-item.ts";
import type { TastikClientSources } from "./local.ts";

export { v4Seed } from "../../imports/adapters/fixtures.ts";
export { testFileTransport, type FileServer } from "./file-transport-testing.ts";

export const onePixelPng = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  ),
  (character) => character.charCodeAt(0),
);

export const testLimits = {
  listsPerAccount: 5,
  itemsPerList: 5,
  tagsPerList: 3,
  searchResults: 50,
  collaboratorsPerList: 2,
};

export async function rejectsWith(promise: Promise<unknown>, status: number, error: ApiErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(TastikApiError);
  await expect(promise).rejects.toMatchObject({ status, body: { error } });
}

export function testTastikClient(
  name: string,
  freshClient: (sources: TastikClientSources) => TastikClient | Promise<TastikClient>,
) {
  describe(name, () => {
    const start = "2026-01-01T00:00:00.000Z";
    const later = "2026-01-01T00:00:05.000Z";
    const missing = "00000000-0000-4000-8000-999999999999";
    let now: string;
    let client: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      now = start;
      client = await freshClient({
        limits: testLimits,
        now: () => now,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
    });

    async function listOf(kind: ListKind) {
      return client.createList({ id: client.newId(), name: `A ${kind} list`, kind });
    }

    test("starts empty, then returns the normalized list", async () => {
      expect(await client.listLists()).toEqual([]);
      const list = await client.createList({
        id: client.newId(),
        name: "  Weekend \t trip  ",
        kind: "simple",
      });
      expect(list).toEqual({
        id: "00000000-0000-4000-8000-000000000001",
        name: "Weekend trip",
        kind: "simple",
        icon: "list",
        color: "stone",
        hideCheckboxes: false,
        showTotal: false,
        role: "owner",
        shared: false,
        itemCount: 0,
        doneCount: 0,
        createdAt: start,
        updatedAt: start,
      });
      expect(await client.listLists()).toEqual([list]);
      const session = await client.session();
      expect(await client.getList(list.id)).toEqual({
        ...list,
        items: [],
        tags: [],
        attachments: [],
        preferences: { showCompleted: true, itemSort: { by: "manual", ascending: true } },
        members: [
          {
            id: session?.account.id,
            name: session?.account.name,
            email: session?.account.email,
            role: "owner",
          },
        ],
      });
    });

    test("keeps a list's icon, colour and hidden checkboxes, and changes them", async () => {
      const list = await client.createList({
        id: client.newId(),
        name: "Trip",
        kind: "simple",
        icon: "plane",
        color: "teal",
      });
      expect(list).toMatchObject({ icon: "plane", color: "teal", hideCheckboxes: false });
      now = later;
      const changed = await client.updateList(list.id, {
        icon: "luggage",
        color: "violet",
        hideCheckboxes: true,
      });
      expect(changed).toEqual({
        ...list,
        icon: "luggage",
        color: "violet",
        hideCheckboxes: true,
        updatedAt: later,
      });
      expect(await client.listLists()).toEqual([changed]);
    });

    test("gives a new list its kind's settings when a form leaves them unset", async () => {
      const list = await client.createList({
        id: client.newId(),
        name: "Barbecue",
        kind: "calculator",
        hideCheckboxes: undefined,
        showTotal: undefined,
      });
      expect(list).toMatchObject({ hideCheckboxes: false, showTotal: true });
    });

    test("refuses an icon or colour outside the set", async () => {
      const list = await listOf("simple");
      await rejectsWith(
        client.updateList(list.id, { color: "neon" as never }),
        400,
        "invalid_input",
      );
      await rejectsWith(
        client.createList({
          id: client.newId(),
          name: "X",
          kind: "simple",
          icon: "rocket" as never,
        }),
        400,
        "invalid_input",
      );
    });

    test("turns a kanban list into a simple one and back, keeping each card's stage", async () => {
      const list = await listOf("kanban");
      const add = (name: string, stage: "todo" | "doing" | "done") =>
        client.createItem(list.id, { id: client.newId(), name, stage });
      await add("Tiles", "done");
      await add("Sink", "todo");
      await add("Plumber", "doing");
      const simple = await client.updateList(list.id, { kind: "simple" });
      expect(simple).toMatchObject({ kind: "simple", itemCount: 3, doneCount: 1 });
      const ticks = (await client.getList(list.id)).items.map((item) => [
        item.name,
        item.kind,
        item.kind !== "kanban" && item.done,
      ]);
      expect(ticks).toEqual([
        ["Tiles", "simple", true],
        ["Sink", "simple", false],
        ["Plumber", "simple", false],
      ]);
      await client.updateList(list.id, { kind: "kanban" });
      const stages = (await client.getList(list.id)).items.map(
        (item) => item.kind === "kanban" && item.stage,
      );
      expect(stages).toEqual(["done", "todo", "doing"]);
    });

    test("a ticked item becomes a Done card, and an unticked Done card goes back to To do", async () => {
      const list = await listOf("kanban");
      const card = await client.createItem(list.id, {
        id: client.newId(),
        name: "Tiles",
        stage: "done",
      });
      const fresh = await client.createItem(list.id, { id: client.newId(), name: "Grout" });
      await client.updateList(list.id, { kind: "simple" });
      await client.updateItem(list.id, card.id, { done: false });
      await client.updateItem(list.id, fresh.id, { done: true });
      await client.updateList(list.id, { kind: "kanban" });
      const stages = (await client.getList(list.id)).items.map(
        (item) => item.kind === "kanban" && item.stage,
      );
      expect(stages).toEqual(["todo", "done"]);
    });

    test("a multi list keeps each item's kind, and other kinds take on the list's", async () => {
      const list = await listOf("simple");
      await client.createItem(list.id, { id: client.newId(), name: "Van", done: true });
      await client.updateList(list.id, { kind: "multi" });
      await client.createItem(list.id, {
        id: client.newId(),
        name: "Boxes",
        kind: "stepper",
        count: 20,
      });
      expect((await client.getList(list.id)).items.map((item) => item.kind)).toEqual([
        "simple",
        "stepper",
      ]);
      await client.updateList(list.id, { kind: "calculator" });
      const items = (await client.getList(list.id)).items;
      expect(items).toMatchObject([
        { kind: "calculator", amount: 0, done: true },
        { kind: "calculator", amount: 0, done: false },
      ]);
      await client.updateList(list.id, { kind: "stepper" });
      expect((await client.getList(list.id)).items).toMatchObject([
        { kind: "stepper", count: 1, step: 1 },
        { kind: "stepper", count: 20, step: 1 },
      ]);
    });

    test("duplicates a list with its settings and items, keeping their state", async () => {
      const list = await client.createList({
        id: client.newId(),
        name: "Groceries",
        kind: "stepper",
        icon: "cart",
        color: "green",
      });
      await client.createItem(list.id, { id: client.newId(), name: "Eggs", count: 12, done: true });
      await client.createItem(list.id, { id: client.newId(), name: "Milk" });
      await client.updateListPreferences(list.id, { showCompleted: false });
      now = later;
      const copyId = client.newId();
      const copy = await client.duplicateList(list.id, { id: copyId, name: "Groceries Copy" });
      expect(copy).toEqual({
        ...list,
        id: copyId,
        name: "Groceries Copy",
        itemCount: 2,
        doneCount: 1,
        createdAt: later,
        updatedAt: later,
      });
      const original = await client.getList(list.id);
      const copied = await client.getList(copyId);
      expect(copied.preferences.showCompleted).toBe(false);
      expect(
        copied.items.map(({ id: _id, listId: _listId, addedBy: _addedBy, ...item }) => item),
      ).toEqual(
        original.items.map(({ id: _id, listId: _listId, addedBy: _addedBy, ...item }) => item),
      );
      expect(copied.items.map((item) => item.addedBy)).toEqual([null, null]);
      expect(copied.items.every((item) => item.listId === copyId)).toBe(true);
      expect(new Set([...original.items, ...copied.items].map((item) => item.id)).size).toBe(4);
      await rejectsWith(
        client.duplicateList(list.id, { id: copyId, name: "Again" }),
        409,
        "id_taken",
      );
      await rejectsWith(
        client.duplicateList(missing, { id: client.newId(), name: "X" }),
        404,
        "list_not_found",
      );
    });

    test("keeps how this account sorts and filters a list", async () => {
      const list = await listOf("simple");
      const preferences = await client.updateListPreferences(list.id, {
        showCompleted: false,
        itemSort: { by: "name", ascending: false },
      });
      expect(preferences).toEqual({
        showCompleted: false,
        itemSort: { by: "name", ascending: false },
      });
      expect((await client.getList(list.id)).preferences).toEqual(preferences);
      expect(await client.updateListPreferences(list.id, { showCompleted: true })).toEqual({
        ...preferences,
        showCompleted: true,
      });
      await rejectsWith(
        client.updateListPreferences(missing, { showCompleted: true }),
        404,
        "list_not_found",
      );
    });

    test("keeps how the account sorts its lists and the list it had open", async () => {
      expect(await client.preferences()).toEqual({
        listSort: { by: "created", ascending: false },
        lastListId: null,
      });
      const list = await listOf("simple");
      const changed = await client.updatePreferences({
        listSort: { by: "name", ascending: true },
        lastListId: list.id,
      });
      expect(changed).toEqual({ listSort: { by: "name", ascending: true }, lastListId: list.id });
      expect(await client.preferences()).toEqual(changed);
      expect(await client.updatePreferences({ lastListId: null })).toEqual({
        ...changed,
        lastListId: null,
      });
    });

    test("keeps the id the device made and refuses one already used", async () => {
      const id = "0190a5e2-7c3b-7d1e-9f00-0000000000aa";
      const list = await client.createList({ id, name: "Packing", kind: "simple" });
      expect(list.id).toBe(id);
      await rejectsWith(client.createList({ id, name: "Again", kind: "simple" }), 409, "id_taken");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Passport" });
      expect((await client.getList(list.id)).items).toEqual([item]);
    });

    test("shows the total on calculator lists unless asked otherwise", async () => {
      expect((await listOf("calculator")).showTotal).toBe(true);
      expect(
        (
          await client.createList({
            id: client.newId(),
            name: "Split",
            kind: "calculator",
            showTotal: false,
          })
        ).showTotal,
      ).toBe(false);
      expect(
        (
          await client.createList({
            id: client.newId(),
            name: "Move",
            kind: "multi",
            showTotal: true,
          })
        ).showTotal,
      ).toBe(true);
    });

    test("lists the newest first, putting later inserts first for equal timestamps", async () => {
      now = later;
      const newest = await listOf("kanban");
      now = start;
      const first = await listOf("simple");
      const second = await listOf("stepper");
      expect((await client.listLists()).map((list) => list.id)).toEqual([
        newest.id,
        second.id,
        first.id,
      ]);
    });

    test.each([" \t ", "a".repeat(limits.nameLength + 1)])(
      "rejects a list name outside the valid length",
      async (name) => {
        await rejectsWith(
          client.createList({ id: client.newId(), name, kind: "simple" }),
          400,
          "invalid_input",
        );
        expect(await client.listLists()).toEqual([]);
      },
    );

    test("renames a list and changes whether it shows the total", async () => {
      const list = await listOf("calculator");
      now = later;
      const renamed = await client.updateList(list.id, { name: " Trip  costs ", showTotal: false });
      expect(renamed).toEqual({ ...list, name: "Trip costs", showTotal: false, updatedAt: later });
      expect(await client.listLists()).toEqual([renamed]);
    });

    test("deletes a list with its items", async () => {
      const list = await listOf("simple");
      await client.createItem(list.id, { id: client.newId(), name: "Passport" });
      await client.deleteList(list.id);
      expect(await client.listLists()).toEqual([]);
      await rejectsWith(client.getList(list.id), 404, "list_not_found");
      await rejectsWith(client.deleteList(list.id), 404, "list_not_found");
    });

    test("adds items with each kind's defaults, at the end of the list", async () => {
      const expected = {
        simple: { kind: "simple", done: false },
        stepper: { kind: "stepper", done: false, count: 1, step: 1 },
        calculator: { kind: "calculator", done: false, amount: 0 },
        kanban: { kind: "kanban", stage: "todo" },
      } as const;
      const me = (await client.session())?.account.id;
      for (const kind of ["simple", "stepper", "calculator", "kanban"] as const) {
        const list = await listOf(kind);
        const first = await client.createItem(list.id, { id: client.newId(), name: " Lemons " });
        const second = await client.createItem(list.id, { id: client.newId(), name: "Eggs" });
        expect(first).toEqual({
          id: expect.any(String),
          listId: list.id,
          name: "Lemons",
          notes: "",
          url: null,
          tagId: null,
          addedBy: me,
          version: 1,
          createdAt: start,
          updatedAt: start,
          ...expected[kind],
        });
        const detail = await client.getList(list.id);
        expect(detail.items).toEqual([first, second]);
        expect(detail.itemCount).toBe(2);
      }
    });

    test("adds items with their starting values", async () => {
      const stepper = await listOf("stepper");
      expect(
        await client.createItem(stepper.id, {
          id: client.newId(),
          name: "Eggs",
          count: 12,
          step: 6,
          done: true,
        }),
      ).toMatchObject({ count: 12, step: 6, done: true });
      const calculator = await listOf("calculator");
      expect(
        await client.createItem(calculator.id, {
          id: client.newId(),
          name: "Refund",
          amount: -24.5,
        }),
      ).toMatchObject({ amount: -24.5 });
      const kanban = await listOf("kanban");
      expect(
        await client.createItem(kanban.id, { id: client.newId(), name: "Plumber", stage: "doing" }),
      ).toMatchObject({ stage: "doing" });
    });

    test("a multi list holds every item kind and starts new items as simple", async () => {
      const list = await listOf("multi");
      expect(await client.createItem(list.id, { id: client.newId(), name: "Van" })).toMatchObject({
        kind: "simple",
      });
      for (const kind of ["stepper", "calculator", "kanban"] as const) {
        expect(
          await client.createItem(list.id, { id: client.newId(), name: kind, kind }),
        ).toMatchObject({ kind });
      }
      expect((await client.getList(list.id)).items.map((item) => item.kind)).toEqual([
        "simple",
        "stepper",
        "calculator",
        "kanban",
      ]);
    });

    test("other lists refuse items of another kind", async () => {
      const list = await listOf("simple");
      await rejectsWith(
        client.createItem(list.id, { id: client.newId(), name: "Boxes", kind: "stepper" }),
        400,
        "item_kind_not_allowed",
      );
      expect((await client.getList(list.id)).items).toEqual([]);
    });

    test.each([
      ["simple", { count: 2 }],
      ["kanban", { done: true }],
      ["calculator", { stage: "done" }],
      ["stepper", { count: -1 }],
      ["stepper", { step: 0 }],
      ["stepper", { step: -0.5 }],
      ["calculator", { amount: limits.amount + 1 }],
    ] as const)("refuses a %s item with %o", async (kind, fields) => {
      const list = await listOf(kind);
      await rejectsWith(
        client.createItem(list.id, { id: client.newId(), name: "Thing", ...fields }),
        400,
        "invalid_input",
      );
    });

    test("updates an item, its list's counts and the list's time", async () => {
      const list = await listOf("stepper");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Lemons" });
      now = later;
      const updated = await client.updateItem(list.id, item.id, {
        name: "Limes",
        count: 6,
        done: true,
        version: item.version,
      });
      expect(updated).toEqual({
        ...item,
        name: "Limes",
        count: 6,
        done: true,
        version: 2,
        updatedAt: later,
      });
      const detail = await client.getList(list.id);
      expect(detail).toMatchObject({
        itemCount: 1,
        doneCount: 1,
        updatedAt: later,
        items: [updated],
      });
      expect((await client.listLists())[0]).toMatchObject({ itemCount: 1, doneCount: 1 });
    });

    test("counts and steps by decimals, rounded to thousandths, never below 0", async () => {
      const list = await listOf("stepper");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Flour" });
      expect(item).toMatchObject({ count: 1, step: 1 });
      const stepped = await client.updateItem(list.id, item.id, {
        step: 0.5,
        count: 12.5,
        version: item.version,
      });
      expect(stepped).toMatchObject({ step: 0.5, count: 12.5 });
      expect(await client.updateItem(list.id, item.id, { count: 0.1 + 0.2 })).toMatchObject({
        count: 0.3,
      });
      await rejectsWith(client.updateItem(list.id, item.id, { count: -0.5 }), 400, "invalid_input");
    });

    test("keeps notes and an http or https link, and refuses other links", async () => {
      const list = await listOf("simple");
      const item = await client.createItem(list.id, {
        id: client.newId(),
        name: "Tent",
        notes: "Two-person\nCheck the poles",
        url: " https://example.com/x ",
      });
      expect(item).toMatchObject({
        notes: "Two-person\nCheck the poles",
        url: "https://example.com/x",
        version: 1,
      });
      await rejectsWith(
        client.updateItem(list.id, item.id, { url: "ftp://x", version: item.version }),
        400,
        "invalid_input",
      );
      const cleared = await client.updateItem(list.id, item.id, {
        url: null,
        notes: "",
        version: item.version,
      });
      expect(cleared).toMatchObject({ url: null, notes: "", version: 2 });
      expect((await client.getList(list.id)).items).toEqual([cleared]);
    });

    test("refuses an edit made on a stale item, but lets ticks and steps through", async () => {
      const list = await listOf("stepper");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Eggs" });
      const first = await client.updateItem(list.id, item.id, {
        name: "Free-range eggs",
        version: item.version,
      });
      await rejectsWith(
        client.updateItem(list.id, item.id, { name: "Duck eggs", version: item.version }),
        409,
        "item_changed",
      );
      await rejectsWith(
        client.updateItem(list.id, item.id, { name: "Duck eggs" }),
        400,
        "invalid_input",
      );
      const ticked = await client.updateItem(list.id, item.id, { done: true, count: 7 });
      expect(ticked).toMatchObject({ name: "Free-range eggs", done: true, count: 7 });
      expect(ticked.version).toBe(first.version);
    });

    test("an add sent twice makes one item, and an id from another list stays taken", async () => {
      const list = await listOf("simple");
      const other = await listOf("simple");
      const id = client.newId();
      const item = await client.createItem(list.id, { id, name: "Passport" });
      expect(await client.createItem(list.id, { id, name: "Passport" })).toEqual(item);
      expect((await client.getList(list.id)).items).toEqual([item]);
      await rejectsWith(client.createItem(other.id, { id, name: "Passport" }), 409, "id_taken");
    });

    test("duplicates an item right after it, unticked; a Done card stays Done", async () => {
      const list = await listOf("multi");
      const eggs = await client.createItem(list.id, {
        id: client.newId(),
        name: "Eggs",
        kind: "stepper",
        count: 6,
        step: 6,
        done: true,
        notes: "Free range",
      });
      const last = await client.createItem(list.id, { id: client.newId(), name: "Milk" });
      const card = await client.createItem(list.id, {
        id: client.newId(),
        name: "Tiles",
        kind: "kanban",
        stage: "done",
      });
      now = later;
      const copyId = client.newId();
      const copy = await client.duplicateItem(list.id, eggs.id, { id: copyId });
      expect(copy).toEqual({
        ...eggs,
        id: copyId,
        done: false,
        createdAt: later,
        updatedAt: later,
      });
      expect(await client.duplicateItem(list.id, eggs.id, { id: copyId })).toEqual(copy);
      const cardCopy = await client.duplicateItem(list.id, card.id, { id: client.newId() });
      expect(cardCopy).toMatchObject({ kind: "kanban", stage: "done" });
      expect((await client.getList(list.id)).items.map((item) => item.id)).toEqual([
        eggs.id,
        copyId,
        last.id,
        card.id,
        cardCopy.id,
      ]);
    });

    test("changes an item's kind in a multi list, converting its state", async () => {
      const list = await listOf("multi");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Van" });
      const calculator = await client.updateItem(list.id, item.id, {
        kind: "calculator",
        version: item.version,
      });
      expect(calculator).toMatchObject({ kind: "calculator", amount: 0, done: false, version: 2 });
      const card = await client.updateItem(list.id, item.id, {
        kind: "kanban",
        stage: "doing",
        version: calculator.version,
      });
      expect(card).toMatchObject({ kind: "kanban", stage: "doing" });
      expect((await client.getList(list.id)).items).toEqual([card]);
      const simple = await listOf("simple");
      const plain = await client.createItem(simple.id, { id: client.newId(), name: "Tent" });
      await rejectsWith(
        client.updateItem(simple.id, plain.id, { kind: "stepper", version: plain.version }),
        400,
        "item_kind_not_allowed",
      );
    });

    test("completes and reopens chosen items or the whole list, moving kanban cards", async () => {
      const list = await listOf("multi");
      const add = (name: string, extra: object = {}) =>
        client.createItem(list.id, { id: client.newId(), name, ...extra });
      const a = await add("A");
      const b = await add("B", { kind: "kanban", stage: "doing" });
      await add("C", { kind: "stepper" });
      now = later;
      const chosen = await client.bulkItems(list.id, {
        action: "complete",
        itemIds: [a.id, b.id],
      });
      expect(chosen).toMatchObject({ doneCount: 2, itemCount: 3, updatedAt: later });
      expect(chosen.items[1]).toMatchObject({ stage: "done", updatedAt: later });
      const all = await client.bulkItems(list.id, { action: "complete" });
      expect(all.doneCount).toBe(3);
      const reopened = await client.bulkItems(list.id, { action: "reopen" });
      expect(reopened.doneCount).toBe(0);
      expect(reopened.items[1]).toMatchObject({ stage: "todo" });
      expect(await client.getList(list.id)).toEqual(reopened);
    });

    test("deletes chosen items, skipping ids no longer there, and deletes completed ones", async () => {
      const list = await listOf("simple");
      const add = (name: string, done = false) =>
        client.createItem(list.id, { id: client.newId(), name, done });
      const a = await add("A", true);
      const b = await add("B");
      const c = await add("C", true);
      await add("D");
      const afterDelete = await client.bulkItems(list.id, {
        action: "delete",
        itemIds: [b.id, missing],
      });
      expect(afterDelete.items.map((item) => item.name)).toEqual(["A", "C", "D"]);
      const left = await client.bulkItems(list.id, { action: "deleteCompleted" });
      expect(left.items.map((item) => item.name)).toEqual(["D"]);
      expect((await client.getList(list.id)).items.map((item) => item.id)).not.toContain(a.id);
      expect(c).toMatchObject({ done: true });
    });

    test("reverses every amount's sign, ticked rows included", async () => {
      const list = await listOf("calculator");
      const add = (name: string, amount: number, done = false) =>
        client.createItem(list.id, { id: client.newId(), name, amount, done });
      const hotel = await add("Hotel", 420);
      await add("Refund", -12, true);
      await add("Nothing", 0);
      const reversed = await client.bulkItems(list.id, { action: "reverseSigns" });
      expect(reversed.items.map((item) => item.kind === "calculator" && item.amount)).toEqual([
        -420, 12, 0,
      ]);
      expect(reversed.items[0]?.version).toBe(hotel.version + 1);
      await rejectsWith(
        client.updateItem(list.id, hotel.id, { amount: 5, version: hotel.version }),
        409,
        "item_changed",
      );
    });

    test("keeps a list's tags by name, unique ignoring case", async () => {
      const list = await listOf("simple");
      const home = await client.createTag(list.id, { id: client.newId(), name: " Home " });
      expect(home).toEqual({ id: expect.any(String), name: "Home" });
      expect(await client.createTag(list.id, { id: home.id, name: "Home" })).toEqual(home);
      await rejectsWith(
        client.createTag(list.id, { id: client.newId(), name: "home" }),
        409,
        "tag_name_taken",
      );
      const errands = await client.createTag(list.id, { id: client.newId(), name: "errands" });
      expect((await client.getList(list.id)).tags.map((tag) => tag.name)).toEqual([
        "errands",
        "Home",
      ]);
      await rejectsWith(
        client.renameTag(list.id, errands.id, { name: "HOME" }),
        409,
        "tag_name_taken",
      );
      expect(await client.renameTag(list.id, errands.id, { name: "Errands" })).toEqual({
        ...errands,
        name: "Errands",
      });
      const other = await listOf("simple");
      await rejectsWith(client.deleteTag(other.id, home.id), 404, "tag_not_found");
    });

    test.each(["rename", "tick", "step", "price"])(
      "a lost create response never grants Undo over another writer's %s",
      async (change) => {
        const kind = change === "step" ? "stepper" : change === "price" ? "calculator" : "simple";
        const list = await listOf(kind);
        const queryClient = createTastikQueryClient(client);
        const confirmed = vi.fn();
        const create = client.createItem.bind(client);
        const response = vi.spyOn(client, "createItem").mockImplementationOnce(async (...args) => {
          const added = await create(...args);
          await client.updateItem(
            list.id,
            added.id,
            change === "step"
              ? { count: 3 }
              : change === "price"
                ? { amount: 19.99, version: added.version }
                : change === "tick"
                  ? { done: true }
                  : { name: "Decaf", version: added.version },
          );
          throw new TypeError("Lost response");
        });
        const add = (name: string) =>
          queryClient
            .getMutationCache()
            .build(queryClient, { ...createItemMutationOptions(client, confirmed), retryDelay: 0 })
            .execute({ listId: list.id, item: { id: client.newId(), name } });
        const replayed = await add("Coffee");
        expect(response).toHaveBeenCalledTimes(2);
        const first = [undefined, { id: replayed.id, name: "Coffee" }];
        expect(confirmed.mock.calls).toEqual([first]);
        expect(replayed).toMatchObject(
          change === "step"
            ? { count: 3 }
            : change === "price"
              ? { amount: 19.99 }
              : change === "tick"
                ? { done: true }
                : { name: "Decaf" },
        );
        const fresh = await add("Tea");
        expect(confirmed.mock.calls).toEqual([first, [fresh, { id: fresh.id, name: "Tea" }]]);
        expect((await client.getList(list.id)).items).toEqual([replayed, fresh]);
        response.mockRestore();
        queryClient.clear();
      },
    );

    test("undo an addition refuses a changed count even with the current timestamp", async () => {
      const list = await listOf("stepper");
      const created = await client.createItem(list.id, {
        id: client.newId(),
        name: "Mint",
        count: 2,
      });
      await client.updateItem(list.id, created.id, { count: 3 });
      const [current] = (await client.getList(list.id)).items;
      await rejectsWith(
        client.bulkItems(list.id, {
          action: "undoAdd",
          expected: [
            {
              id: created.id,
              version: created.version,
              updatedAt: current!.updatedAt,
              state: false,
              count: 2,
            },
          ],
        }),
        409,
        "item_changed",
      );
      expect((await client.getList(list.id)).items).toMatchObject([{ name: "Mint", count: 3 }]);
    });

    test("undo an addition only when the entire batch is unchanged", async () => {
      const list = await listOf("simple");
      const add = (name: string) => client.createItem(list.id, { id: client.newId(), name });
      const a = await add("Tea"),
        b = await add("Rice");
      const expected = [a, b].map(({ id, version, updatedAt }) => ({
        id,
        version,
        updatedAt,
        state: false,
        count: null,
      }));
      await client.updateItem(list.id, b.id, { name: "Beans", version: b.version });
      await rejectsWith(
        client.bulkItems(list.id, { action: "undoAdd", expected }),
        409,
        "item_changed",
      );
      expect((await client.getList(list.id)).items.map((i) => i.name)).toEqual(["Tea", "Beans"]);
      const c = await add("Salt");
      const result = await client.bulkItems(list.id, {
        action: "undoAdd",
        expected: [
          expected[0]!,
          { id: c.id, version: c.version, updatedAt: c.updatedAt, state: false, count: null },
        ],
      });
      expect(result.items.map((i) => i.name)).toEqual(["Beans"]);
    });

    test("tags items in the editor or in bulk, and deleting a tag untags its items", async () => {
      const list = await listOf("simple");
      const other = await listOf("simple");
      const home = await client.createTag(list.id, { id: client.newId(), name: "Home" });
      const foreign = await client.createTag(other.id, { id: client.newId(), name: "Away" });
      const a = await client.createItem(list.id, { id: client.newId(), name: "A", tagId: home.id });
      const b = await client.createItem(list.id, { id: client.newId(), name: "B" });
      const c = await client.createItem(list.id, { id: client.newId(), name: "C" });
      expect(a.tagId).toBe(home.id);
      await rejectsWith(
        client.updateItem(list.id, b.id, { tagId: foreign.id, version: b.version }),
        404,
        "tag_not_found",
      );
      const tagged = await client.updateItem(list.id, b.id, { tagId: home.id, version: b.version });
      expect(tagged).toMatchObject({ tagId: home.id, version: 2 });
      const bulk = await client.bulkItems(list.id, {
        action: "tag",
        itemIds: [c.id],
        tagId: home.id,
      });
      expect(bulk.items.map((item) => item.tagId)).toEqual([home.id, home.id, home.id]);
      await client.bulkItems(list.id, { action: "tag", itemIds: [a.id], tagId: null });
      await client.deleteTag(list.id, home.id);
      const detail = await client.getList(list.id);
      expect(detail.tags).toEqual([]);
      expect(detail.items.map((item) => item.tagId)).toEqual([null, null, null]);
    });

    test("stops at the tag limit for a list", async () => {
      const list = await listOf("simple");
      const tagLimit = testLimits.tagsPerList;
      for (let index = 0; index < tagLimit; index++) {
        await client.createTag(list.id, { id: client.newId(), name: `Tag ${index}` });
      }
      await rejectsWith(
        client.createTag(list.id, { id: client.newId(), name: "One more" }),
        409,
        "tag_limit_reached",
      );
    });

    test("a copied list has its own tags, set on the same items", async () => {
      const list = await listOf("simple");
      const home = await client.createTag(list.id, { id: client.newId(), name: "Home" });
      await client.createItem(list.id, { id: client.newId(), name: "A", tagId: home.id });
      await client.createItem(list.id, { id: client.newId(), name: "B" });
      const copy = await client.duplicateList(list.id, { id: client.newId(), name: "Copy" });
      const copied = await client.getList(copy.id);
      expect(copied.tags).toEqual([{ id: expect.any(String), name: "Home" }]);
      expect(copied.tags[0]?.id).not.toBe(home.id);
      expect(copied.items.map((item) => item.tagId)).toEqual([copied.tags[0]?.id, null]);
    });

    test("searches list names, item names and notes, and tag names", async () => {
      const groceries = await client.createList({
        id: client.newId(),
        name: "Groceries",
        kind: "simple",
      });
      const milkRun = await client.createList({
        id: client.newId(),
        name: "Milk run",
        kind: "simple",
      });
      const milk = await client.createItem(groceries.id, {
        id: client.newId(),
        name: "Oat MILK",
        done: true,
      });
      await client.createItem(groceries.id, {
        id: client.newId(),
        name: "Coffee",
        notes: "with milk",
      });
      await client.createItem(groceries.id, { id: client.newId(), name: "Bread" });
      const tag = await client.createTag(milkRun.id, { id: client.newId(), name: "Milkman" });
      const found = await client.search("  milk ");
      expect(found.more).toBe(false);
      expect(
        found.results.map((result) =>
          result.match === "list"
            ? ["list", result.list.name]
            : result.match === "tag"
              ? ["tag", result.list.name, result.tag.name]
              : ["item", result.list.name, result.item.name],
        ),
      ).toEqual(
        expect.arrayContaining([
          ["list", "Milk run"],
          ["tag", "Milk run", tag.name],
          ["item", "Groceries", milk.name],
          ["item", "Groceries", "Coffee"],
        ]),
      );
      expect(found.results).toHaveLength(4);
      await rejectsWith(client.search("mi"), 400, "invalid_input");
    });

    test("a search ignores capitals and Portuguese accents, in what is saved and in what is typed", async () => {
      const list = await client.createList({
        id: client.newId(),
        name: "ÁGUA e pão",
        kind: "simple",
      });
      await client.createItem(list.id, { id: client.newId(), name: "Água com gás" });
      await client.createItem(list.id, {
        id: client.newId(),
        name: "Jarra",
        notes: "Para a água da MAÇÃ",
      });
      await client.createItem(list.id, { id: client.newId(), name: "Avó" });
      await client.createTag(list.id, { id: client.newId(), name: "Águas" });
      for (const typed of ["água", "agua", "ÁGUA", "Agua"]) {
        const { results } = await client.search(typed);
        expect(results.map(({ match }) => match).sort()).toEqual(["item", "item", "list", "tag"]);
      }
      const items = async (typed: string) =>
        (await client.search(typed)).results.map(
          (found) => found.match === "item" && found.item.name,
        );
      expect(await items("maca")).toEqual(["Jarra"]);
      expect(await items("AVÔ")).toEqual(["Avó"]);
    });

    test("counts a kanban item as done when it reaches Done", async () => {
      const list = await listOf("kanban");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Tiles" });
      await client.updateItem(list.id, item.id, { stage: "done" });
      expect(await client.getList(list.id)).toMatchObject({ doneCount: 1 });
    });

    test("refuses changes that don't belong to the item's kind", async () => {
      const list = await listOf("multi");
      const item = await client.createItem(list.id, {
        id: client.newId(),
        name: "Books",
        kind: "kanban",
      });
      await rejectsWith(client.updateItem(list.id, item.id, { done: true }), 400, "invalid_input");
      await rejectsWith(client.updateItem(list.id, item.id, { name: " " }), 400, "invalid_input");
      expect((await client.getList(list.id)).items).toEqual([item]);
    });

    test("moves an item in front of another, to the end, and across kanban stages", async () => {
      const list = await listOf("kanban");
      const [a, b, c] = [
        await client.createItem(list.id, { id: client.newId(), name: "A" }),
        await client.createItem(list.id, { id: client.newId(), name: "B" }),
        await client.createItem(list.id, { id: client.newId(), name: "C" }),
      ];
      const ids = async () => (await client.getList(list.id)).items.map((item) => item.name);
      now = later;
      const detail = await client.moveItem(list.id, c.id, { before: a.id, stage: "doing" });
      expect(detail.items.map((item) => [item.name, item.kind === "kanban" && item.stage])).toEqual(
        [
          ["C", "doing"],
          ["A", "todo"],
          ["B", "todo"],
        ],
      );
      expect(detail.items[0]?.updatedAt).toBe(later);
      expect(await client.getList(list.id)).toEqual(detail);
      await client.moveItem(list.id, c.id, { before: null });
      expect(await ids()).toEqual(["A", "B", "C"]);
      await client.moveItem(list.id, a.id, { before: c.id });
      expect(await ids()).toEqual(["B", "A", "C"]);
      await client.moveItem(list.id, c.id, { before: b.id });
      await client.moveItem(list.id, b.id, { before: a.id });
      expect(await ids()).toEqual(["C", "B", "A"]);
    });

    test("refuses a move to a stage outside kanban, or in front of a missing item", async () => {
      const list = await listOf("multi");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Van" });
      await rejectsWith(
        client.moveItem(list.id, item.id, { before: null, stage: "done" }),
        400,
        "invalid_input",
      );
      await rejectsWith(
        client.moveItem(list.id, item.id, { before: missing }),
        404,
        "item_not_found",
      );
      await rejectsWith(
        client.moveItem(list.id, item.id, { before: item.id }),
        400,
        "invalid_input",
      );
    });

    test("deletes an item", async () => {
      const list = await listOf("simple");
      const keep = await client.createItem(list.id, { id: client.newId(), name: "Keep" });
      const drop = await client.createItem(list.id, { id: client.newId(), name: "Drop" });
      await client.deleteItem(list.id, drop.id);
      expect(await client.getList(list.id)).toMatchObject({ itemCount: 1, items: [keep] });
      await rejectsWith(client.deleteItem(list.id, drop.id), 404, "item_not_found");
    });

    test("answers not found for a missing list or item", async () => {
      const list = await listOf("simple");
      await rejectsWith(client.getList(missing), 404, "list_not_found");
      await rejectsWith(client.updateList(missing, { name: "X" }), 404, "list_not_found");
      await rejectsWith(
        client.createItem(missing, { id: client.newId(), name: "X" }),
        404,
        "list_not_found",
      );
      await rejectsWith(
        client.updateItem(list.id, missing, { name: "X", version: 1 }),
        404,
        "item_not_found",
      );
      await rejectsWith(client.deleteItem(list.id, missing), 404, "item_not_found");
    });

    test("checks an add in order: the list, the tag, the id, then the limit", async () => {
      const full = await listOf("simple");
      const other = await listOf("simple");
      const elsewhere = await client.createItem(other.id, { id: client.newId(), name: "Passport" });
      let last = elsewhere;
      for (let index = 0; index < testLimits.itemsPerList; index++) {
        last = await client.createItem(full.id, { id: client.newId(), name: `Item ${index}` });
      }
      await rejectsWith(
        client.createItem(missing, { id: elsewhere.id, name: "X" }),
        404,
        "list_not_found",
      );
      await rejectsWith(
        client.createItem(full.id, { id: elsewhere.id, name: "X", tagId: missing }),
        404,
        "tag_not_found",
      );
      await rejectsWith(
        client.createItem(full.id, { id: elsewhere.id, name: "X" }),
        409,
        "id_taken",
      );
      expect(await client.createItem(full.id, { id: last.id, name: last.name })).toEqual(last);
      await rejectsWith(
        client.createItem(full.id, { id: client.newId(), name: "One more" }),
        409,
        "item_limit_reached",
      );
    });

    test("checks an edit in order: the list, the item, the version, then the tag", async () => {
      const list = await listOf("simple");
      const item = await client.createItem(list.id, { id: client.newId(), name: "Milk" });
      await rejectsWith(
        client.updateItem(missing, item.id, { name: "X", version: item.version }),
        404,
        "list_not_found",
      );
      await rejectsWith(
        client.updateItem(list.id, missing, { name: "X", version: item.version }),
        404,
        "item_not_found",
      );
      await rejectsWith(
        client.updateItem(list.id, item.id, {
          name: "X",
          version: item.version + 1,
          tagId: missing,
        }),
        409,
        "item_changed",
      );
      await rejectsWith(
        client.updateItem(list.id, item.id, { name: "X", version: item.version, tagId: missing }),
        404,
        "tag_not_found",
      );
      expect(await client.getList(list.id)).toMatchObject({ items: [item] });
    });

    test("stops at the item limit for a list", async () => {
      const list = await listOf("simple");
      for (let index = 0; index < testLimits.itemsPerList; index++) {
        await client.createItem(list.id, { id: client.newId(), name: `Item ${index}` });
      }
      await rejectsWith(
        client.createItem(list.id, { id: client.newId(), name: "One more" }),
        409,
        "item_limit_reached",
      );
    });

    test("stops at the list limit for an account", async () => {
      for (let index = 0; index < testLimits.listsPerAccount; index++) {
        await client.createList({ id: client.newId(), name: `List ${index}`, kind: "simple" });
      }
      await rejectsWith(
        client.createList({ id: client.newId(), name: "One more", kind: "simple" }),
        409,
        "list_limit_reached",
      );
    });

    test("keeps an add and a tick made offline across a restart and sends them in order", async () => {
      const storage = memoryOfflineStorage();
      const list = await listOf("simple");
      const detail = listQueryOptions(client, list.id);
      const before = createTastikQueryClient(client);
      await before.fetchQuery(sessionQueryOptions(client));
      await before.fetchQuery(detail);
      const stopBefore = await keepOffline(before, storage, { throttleTime: 0 });
      onlineManager.setOnline(false);
      try {
        const itemId = client.newId();
        const mutations = before.getMutationCache();
        void mutations
          .build(before, createItemMutationOptions(client))
          .execute({ listId: list.id, item: { id: itemId, name: "Passport" } })
          .catch(() => undefined);
        void mutations
          .build(before, updateItemMutationOptions(client))
          .execute({ listId: list.id, itemId, changes: { done: true } })
          .catch(() => undefined);
        await vi.waitFor(() =>
          expect(before.getQueryData(detail.queryKey)?.items).toMatchObject([
            { id: itemId, name: "Passport", done: true },
          ]),
        );
        await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
        stopBefore();
        before.clear();

        const after = createTastikQueryClient(client);
        const stopAfter = await keepOffline(after, storage, { throttleTime: 0 });
        after.mount();
        try {
          expect(after.getQueryData(detail.queryKey)?.items).toMatchObject([
            { id: itemId, done: true },
          ]);
          expect(after.isMutating()).toBe(2);
          await after.refetchQueries();
          await vi.waitFor(() =>
            expect(
              after
                .getMutationCache()
                .getAll()
                .map((mutation) => mutation.state.isPaused),
            ).toEqual([true, true]),
          );
          await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
          onlineManager.setOnline(true);
          await vi.waitFor(() => expect(after.isMutating()).toBe(0));
          expect((await client.getList(list.id)).items).toMatchObject([
            { id: itemId, name: "Passport", done: true },
          ]);
        } finally {
          stopAfter();
          after.unmount();
          after.clear();
        }
      } finally {
        onlineManager.setOnline(true);
      }
    });

    test("writes an added item into the cached lists and list without loading them again", async () => {
      const queryClient = new QueryClient();
      const stops: (() => void)[] = [];
      try {
        const list = await listOf("simple");
        const lists = listsQueryOptions(client);
        const detail = listQueryOptions(client, list.id);
        stops.push(
          new QueryObserver(queryClient, lists).subscribe(() => undefined),
          new QueryObserver(queryClient, detail).subscribe(() => undefined),
        );
        await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
        const loads = [vi.spyOn(client, "getList"), vi.spyOn(client, "listLists")];
        now = later;
        const item = await queryClient
          .getMutationCache()
          .build(queryClient, createItemMutationOptions(client))
          .execute({ listId: list.id, item: { id: client.newId(), name: "Passport" } });
        for (const load of loads) expect(load).not.toHaveBeenCalled();
        expect(queryClient.getQueryData(detail.queryKey)).toMatchObject({
          items: [item],
          itemCount: 1,
          updatedAt: later,
        });
        expect(queryClient.getQueryData(lists.queryKey)).toEqual(await client.listLists());
      } finally {
        for (const stop of stops) stop();
        queryClient.clear();
      }
    });
  });
}

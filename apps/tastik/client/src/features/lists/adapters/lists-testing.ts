import { limits } from "@tastik/contracts";
import { expect } from "vitest";
import {
  later,
  missing,
  rejectsWith,
  start,
  testLimits,
  type ClientTest,
} from "./client-testing.ts";

export function listTests(test: ClientTest) {
  test("starts empty, then returns the normalized list", async ({ client }) => {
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

  test("keeps a list's icon, colour and hidden checkboxes, and changes them", async ({
    client,
    clock,
  }) => {
    const list = await client.createList({
      id: client.newId(),
      name: "Trip",
      kind: "simple",
      icon: "plane",
      color: "teal",
    });
    expect(list).toMatchObject({ icon: "plane", color: "teal", hideCheckboxes: false });
    clock.now = later;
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

  test("gives a new list its kind's settings when a form leaves them unset", async ({ client }) => {
    const list = await client.createList({
      id: client.newId(),
      name: "Barbecue",
      kind: "calculator",
      hideCheckboxes: undefined,
      showTotal: undefined,
    });
    expect(list).toMatchObject({ hideCheckboxes: false, showTotal: true });
  });

  test("refuses an icon or colour outside the set", async ({ client, listOf }) => {
    const list = await listOf("simple");
    await rejectsWith(client.updateList(list.id, { color: "neon" as never }), 400, "invalid_input");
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

  test("turns a kanban list into a simple one and back, keeping each card's stage", async ({
    client,
    listOf,
  }) => {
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

  test("a ticked item becomes a Done card, and an unticked Done card goes back to To do", async ({
    client,
    listOf,
  }) => {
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

  test("a multi list keeps each item's kind, and other kinds take on the list's", async ({
    client,
    listOf,
  }) => {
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

  test("duplicates a list with its settings and items, keeping their state", async ({
    client,
    clock,
  }) => {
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
    clock.now = later;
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

  test("keeps how this account sorts and filters a list", async ({ client, listOf }) => {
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

  test("keeps how the account sorts its lists and the list it had open", async ({
    client,
    listOf,
  }) => {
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

  test("keeps the id the device made and refuses one already used", async ({ client }) => {
    const id = "0190a5e2-7c3b-7d1e-9f00-0000000000aa";
    const list = await client.createList({ id, name: "Packing", kind: "simple" });
    expect(list.id).toBe(id);
    await rejectsWith(client.createList({ id, name: "Again", kind: "simple" }), 409, "id_taken");
    const item = await client.createItem(list.id, { id: client.newId(), name: "Passport" });
    expect((await client.getList(list.id)).items).toEqual([item]);
  });

  test("shows the total on calculator lists unless asked otherwise", async ({ client, listOf }) => {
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

  test("lists the newest first, putting later inserts first for equal timestamps", async ({
    client,
    clock,
    listOf,
  }) => {
    clock.now = later;
    const newest = await listOf("kanban");
    clock.now = start;
    const first = await listOf("simple");
    const second = await listOf("stepper");
    expect((await client.listLists()).map((list) => list.id)).toEqual([
      newest.id,
      second.id,
      first.id,
    ]);
  });

  test.for([" \t ", "a".repeat(limits.nameLength + 1)])(
    "rejects a list name outside the valid length",
    async (name, { client }) => {
      await rejectsWith(
        client.createList({ id: client.newId(), name, kind: "simple" }),
        400,
        "invalid_input",
      );
      expect(await client.listLists()).toEqual([]);
    },
  );

  test("renames a list and changes whether it shows the total", async ({
    client,
    clock,
    listOf,
  }) => {
    const list = await listOf("calculator");
    clock.now = later;
    const renamed = await client.updateList(list.id, { name: " Trip  costs ", showTotal: false });
    expect(renamed).toEqual({ ...list, name: "Trip costs", showTotal: false, updatedAt: later });
    expect(await client.listLists()).toEqual([renamed]);
  });

  test("deletes a list with its items", async ({ client, listOf }) => {
    const list = await listOf("simple");
    await client.createItem(list.id, { id: client.newId(), name: "Passport" });
    await client.deleteList(list.id);
    expect(await client.listLists()).toEqual([]);
    await rejectsWith(client.getList(list.id), 404, "list_not_found");
    await rejectsWith(client.deleteList(list.id), 404, "list_not_found");
  });

  test("refuses a change it can't read before looking for the list", async ({ client }) => {
    await rejectsWith(client.updateList(missing, { name: "" }), 400, "invalid_input");
    await rejectsWith(
      client.createItem(missing, { id: client.newId(), name: "" }),
      400,
      "invalid_input",
    );
  });

  test("stops at the list limit for an account", async ({ client }) => {
    for (let index = 0; index < testLimits.listsPerAccount; index++) {
      await client.createList({ id: client.newId(), name: `List ${index}`, kind: "simple" });
    }
    await rejectsWith(
      client.createList({ id: client.newId(), name: "One more", kind: "simple" }),
      409,
      "list_limit_reached",
    );
  });
}

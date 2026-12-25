import { additionSnapshot } from "@tastik/contracts";
import { expect } from "vitest";
import { rejectsWith } from "../../account/adapters/testing.ts";
import { later, missing, type ClientTest } from "./client-testing.ts";

export function itemChangeTests(test: ClientTest) {
  test("completes and reopens chosen items or the whole list, moving kanban cards", async ({
    client,
    clock,
    listOf,
  }) => {
    const list = await listOf("multi");
    const add = (name: string, extra: object = {}) =>
      client.createItem(list.id, { id: client.newId(), name, ...extra });
    const a = await add("A");
    const b = await add("B", { kind: "kanban", stage: "doing" });
    await add("C", { kind: "stepper" });
    clock.now = later;
    const chosen = await client.bulkItems(list.id, {
      action: "complete",
      itemIds: [a.id, b.id],
    });
    expect(chosen).toMatchObject({ doneCount: 2, itemCount: 3, updatedAt: later });
    expect(chosen.items[1]).toMatchObject({ stage: "done", updatedAt: later });
    const started = await add("D", { kind: "kanban", stage: "doing" });
    const undone = await client.bulkItems(list.id, { action: "reopen" });
    expect(undone.items.at(-1)).toMatchObject({ id: started.id, stage: "doing" });
    const all = await client.bulkItems(list.id, { action: "complete" });
    expect(all.doneCount).toBe(4);
    const reopened = await client.bulkItems(list.id, { action: "reopen" });
    expect(reopened.doneCount).toBe(0);
    expect(reopened.items[1]).toMatchObject({ stage: "todo" });
    expect(await client.getList(list.id)).toEqual(reopened);
  });

  test("deletes chosen items, skipping ids no longer there, and deletes completed ones", async ({
    client,
    listOf,
  }) => {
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

  test("reverses every amount's sign, ticked rows included", async ({ client, listOf }) => {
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

  test("undo an addition only when the entire batch is unchanged", async ({ client, listOf }) => {
    const list = await listOf("simple");
    const add = (name: string) => client.createItem(list.id, { id: client.newId(), name });
    const a = await add("Tea"),
      b = await add("Rice");
    const expected = [a, b].map(additionSnapshot);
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
      expected: [expected[0]!, additionSnapshot(c)],
    });
    expect(result.items.map((i) => i.name)).toEqual(["Beans"]);
  });

  test("undo keeps an added item someone has counted since", async ({ client, listOf }) => {
    const list = await listOf("stepper");
    const added = await client.createItem(list.id, { id: client.newId(), name: "Eggs", count: 2 });
    const undo = (item: typeof added) =>
      client.bulkItems(list.id, { action: "undoAdd", expected: [additionSnapshot(item)] });
    const counted = await client.updateItem(list.id, added.id, { count: 3 });
    await rejectsWith(undo(added), 409, "item_changed");
    expect((await client.getList(list.id)).items).toMatchObject([{ name: "Eggs", count: 3 }]);
    expect((await undo(counted)).items).toEqual([]);
  });

  test("moves an item in front of another, to the end, and across kanban stages", async ({
    client,
    clock,
    listOf,
  }) => {
    const list = await listOf("kanban");
    const [a, b, c] = [
      await client.createItem(list.id, { id: client.newId(), name: "A" }),
      await client.createItem(list.id, { id: client.newId(), name: "B" }),
      await client.createItem(list.id, { id: client.newId(), name: "C" }),
    ];
    const ids = async () => (await client.getList(list.id)).items.map((item) => item.name);
    clock.now = later;
    const detail = await client.moveItem(list.id, c.id, { before: a.id, stage: "doing" });
    expect(detail.items.map((item) => [item.name, item.kind === "kanban" && item.stage])).toEqual([
      ["C", "doing"],
      ["A", "todo"],
      ["B", "todo"],
    ]);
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
}

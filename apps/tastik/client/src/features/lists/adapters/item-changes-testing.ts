import { expect } from "vitest";
import { later, missing, rejectsWith, type ClientTest } from "./client-testing.ts";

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
    const all = await client.bulkItems(list.id, { action: "complete" });
    expect(all.doneCount).toBe(3);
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

  test("an edit sent again after its answer was lost is saved once, and a different one is refused", async ({
    client,
    listOf,
  }) => {
    const list = await listOf("simple");
    const { id, version } = await client.createItem(list.id, { id: client.newId(), name: "Mint" });
    const edit = { name: "Basil", notes: "Fresh", version };
    const saved = await client.updateItem(list.id, id, edit);
    expect(await client.updateItem(list.id, id, edit)).toEqual(saved);
    await rejectsWith(
      client.updateItem(list.id, id, { ...edit, name: "Parsley" }),
      409,
      "item_changed",
    );
    await client.updateItem(list.id, id, { notes: "", version: saved.version });
    await rejectsWith(client.updateItem(list.id, id, edit), 409, "item_changed");
    expect((await client.getList(list.id)).items).toMatchObject([
      { name: "Basil", notes: "", version: version + 2 },
    ]);
  });

  test("undo an addition refuses a changed count even with the current timestamp", async ({
    client,
    listOf,
  }) => {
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

  test("undo an addition only when the entire batch is unchanged", async ({ client, listOf }) => {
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

  test("refuses a move to a stage outside kanban, or in front of a missing item", async ({
    client,
    listOf,
  }) => {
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
    await rejectsWith(client.moveItem(list.id, item.id, { before: item.id }), 400, "invalid_input");
  });
}

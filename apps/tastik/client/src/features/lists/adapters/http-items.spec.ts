import { additionSnapshot, limits, type ListKind } from "@tastik/contracts";
import { beforeEach, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";
import {
  aListOf,
  later,
  missing,
  start,
  tastikServer,
  testLimits,
} from "../../../server-testing.ts";

const server = tastikServer();
let client: TastikClient;

beforeEach(async () => {
  ({ client } = await server.signUp());
});

const listOf = (kind: ListKind) => aListOf(client, kind);

test("adds items with each kind's defaults, at the end of the list", async () => {
  const expected = {
    simple: { kind: "simple", done: false },
    stepper: { kind: "stepper", done: false, count: 1, step: 1 },
    calculator: { kind: "calculator", done: false, count: 1, amount: 0 },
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

test.for([
  ["simple", { count: 2 }],
  ["kanban", { done: true }],
  ["calculator", { stage: "done" }],
  ["stepper", { count: -1 }],
  ["stepper", { step: 0 }],
  ["stepper", { step: -0.5 }],
  ["calculator", { amount: limits.amount + 1 }],
] as const)("refuses a %s item with %o", async ([kind, fields]) => {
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
  server.now = later;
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
  server.now = later;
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

test("an item that was counted keeps its count when it gets a price", async () => {
  const list = await listOf("multi");
  const coffee = await client.createItem(list.id, {
    id: client.newId(),
    name: "Coffee",
    kind: "stepper",
    count: 3,
  });
  expect(
    await client.updateItem(list.id, coffee.id, {
      kind: "calculator",
      amount: 5.9,
      version: coffee.version,
    }),
  ).toMatchObject({ count: 3, amount: 5.9 });
  expect(await client.updateItem(list.id, coffee.id, { count: 4 })).toMatchObject({
    count: 4,
    version: coffee.version + 1,
  });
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

test("deletes an item", async () => {
  const list = await listOf("simple");
  const keep = await client.createItem(list.id, { id: client.newId(), name: "Keep" });
  const drop = await client.createItem(list.id, { id: client.newId(), name: "Drop" });
  await client.deleteItem(list.id, drop.id);
  expect(await client.getList(list.id)).toMatchObject({ itemCount: 1, items: [keep] });
  await rejectsWith(client.deleteItem(list.id, drop.id), 404, "item_not_found");
});

test("adds an item in front of another, or at the end when that one is gone", async () => {
  const list = await listOf("simple");
  const add = (name: string, before?: string) =>
    client.createItem(list.id, { id: client.newId(), name, before });
  const bread = await add("Bread");
  const tea = await add("Tea", bread.id);
  await client.deleteItem(list.id, bread.id);
  await add("Milk", bread.id);
  await add("Eggs", tea.id);
  const { items } = await client.getList(list.id);
  expect(items.map(({ name }) => name)).toEqual(["Eggs", "Tea", "Milk"]);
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

test("completes and reopens chosen items or the whole list, moving kanban cards", async () => {
  const list = await listOf("multi");
  const add = (name: string, extra: object = {}) =>
    client.createItem(list.id, { id: client.newId(), name, ...extra });
  const a = await add("A");
  const b = await add("B", { kind: "kanban", stage: "doing" });
  await add("C", { kind: "stepper" });
  server.now = later;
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

test("undo an addition only when the entire batch is unchanged", async () => {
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

test("undo keeps an added item someone has counted since", async () => {
  const list = await listOf("stepper");
  const added = await client.createItem(list.id, { id: client.newId(), name: "Eggs", count: 2 });
  const undo = (item: typeof added) =>
    client.bulkItems(list.id, { action: "undoAdd", expected: [additionSnapshot(item)] });
  const counted = await client.updateItem(list.id, added.id, { count: 3 });
  await rejectsWith(undo(added), 409, "item_changed");
  expect((await client.getList(list.id)).items).toMatchObject([{ name: "Eggs", count: 3 }]);
  expect((await undo(counted)).items).toEqual([]);
});

test("moves an item in front of another, to the end, and across kanban stages", async () => {
  const list = await listOf("kanban");
  const [a, b, c] = [
    await client.createItem(list.id, { id: client.newId(), name: "A" }),
    await client.createItem(list.id, { id: client.newId(), name: "B" }),
    await client.createItem(list.id, { id: client.newId(), name: "C" }),
  ];
  const ids = async () => (await client.getList(list.id)).items.map((item) => item.name);
  server.now = later;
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

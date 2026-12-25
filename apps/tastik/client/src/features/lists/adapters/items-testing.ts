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

export function itemTests(test: ClientTest) {
  test("adds items with each kind's defaults, at the end of the list", async ({
    client,
    listOf,
  }) => {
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

  test("adds items with their starting values", async ({ client, listOf }) => {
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
        count: 2,
        amount: -24.5,
      }),
    ).toMatchObject({ count: 2, amount: -24.5 });
    const kanban = await listOf("kanban");
    expect(
      await client.createItem(kanban.id, { id: client.newId(), name: "Plumber", stage: "doing" }),
    ).toMatchObject({ stage: "doing" });
  });

  test("a multi list holds every item kind and starts new items as simple", async ({
    client,
    listOf,
  }) => {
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

  test("other lists refuse items of another kind", async ({ client, listOf }) => {
    const list = await listOf("simple");
    await rejectsWith(
      client.createItem(list.id, { id: client.newId(), name: "Boxes", kind: "stepper" }),
      400,
      "item_kind_not_allowed",
    );
    expect((await client.getList(list.id)).items).toEqual([]);
  });

  test.for([
    ["simple", { count: 2 }],
    ["kanban", { done: true }],
    ["calculator", { stage: "done" }],
    ["stepper", { count: -1 }],
    ["stepper", { step: 0 }],
    ["stepper", { step: -0.5 }],
    ["calculator", { amount: limits.amount + 1 }],
  ] as const)("refuses a %s item with %o", async ([kind, fields], { client, listOf }) => {
    const list = await listOf(kind);
    await rejectsWith(
      client.createItem(list.id, { id: client.newId(), name: "Thing", ...fields }),
      400,
      "invalid_input",
    );
  });

  test("updates an item, its list's counts and the list's time", async ({
    client,
    clock,
    listOf,
  }) => {
    const list = await listOf("stepper");
    const item = await client.createItem(list.id, { id: client.newId(), name: "Lemons" });
    clock.now = later;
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

  test("counts and steps by decimals, rounded to thousandths, never below 0", async ({
    client,
    listOf,
  }) => {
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

  test("keeps notes and an http or https link, and refuses other links", async ({
    client,
    listOf,
  }) => {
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

  test("refuses an edit made on a stale item, but lets ticks and steps through", async ({
    client,
    listOf,
  }) => {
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

  test("an add sent twice makes one item, and an id from another list stays taken", async ({
    client,
    listOf,
  }) => {
    const list = await listOf("simple");
    const other = await listOf("simple");
    const id = client.newId();
    const item = await client.createItem(list.id, { id, name: "Passport" });
    expect(await client.createItem(list.id, { id, name: "Passport" })).toEqual(item);
    expect((await client.getList(list.id)).items).toEqual([item]);
    await rejectsWith(client.createItem(other.id, { id, name: "Passport" }), 409, "id_taken");
  });

  test("duplicates an item right after it, unticked; a Done card stays Done", async ({
    client,
    clock,
    listOf,
  }) => {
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
    clock.now = later;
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

  test("an item that was counted keeps its count when it gets a price", async ({
    client,
    listOf,
  }) => {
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

  test("changes an item's kind in a multi list, converting its state", async ({
    client,
    listOf,
  }) => {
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

  test("counts a kanban item as done when it reaches Done", async ({ client, listOf }) => {
    const list = await listOf("kanban");
    const item = await client.createItem(list.id, { id: client.newId(), name: "Tiles" });
    await client.updateItem(list.id, item.id, { stage: "done" });
    expect(await client.getList(list.id)).toMatchObject({ doneCount: 1 });
  });

  test("refuses changes that don't belong to the item's kind", async ({ client, listOf }) => {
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

  test("deletes an item", async ({ client, listOf }) => {
    const list = await listOf("simple");
    const keep = await client.createItem(list.id, { id: client.newId(), name: "Keep" });
    const drop = await client.createItem(list.id, { id: client.newId(), name: "Drop" });
    await client.deleteItem(list.id, drop.id);
    expect(await client.getList(list.id)).toMatchObject({ itemCount: 1, items: [keep] });
    await rejectsWith(client.deleteItem(list.id, drop.id), 404, "item_not_found");
  });

  test("adds an item in front of another, or at the end when that one is gone", async ({
    client,
    listOf,
  }) => {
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

  test("answers not found for a missing list or item", async ({ client, listOf }) => {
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

  test("checks an add in order: the list, the tag, the id, then the limit", async ({
    client,
    listOf,
  }) => {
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
    await rejectsWith(client.createItem(full.id, { id: elsewhere.id, name: "X" }), 409, "id_taken");
    expect(await client.createItem(full.id, { id: last.id, name: last.name })).toEqual(last);
    await rejectsWith(
      client.createItem(full.id, { id: client.newId(), name: "One more" }),
      409,
      "item_limit_reached",
    );
  });

  test("checks an edit in order: the list, the item, the version, then the tag", async ({
    client,
    listOf,
  }) => {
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

  test("stops at the item limit for a list", async ({ client, listOf }) => {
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
}

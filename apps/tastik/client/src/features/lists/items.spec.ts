import { listTotal, tickedTotal, visibleItems } from "@tastik/contracts";
import { expect, test } from "vitest";
import { testTastik } from "../../testing.ts";
import { taggedWith, tagSections } from "./items.ts";

test("totals what's left: each unticked amount times how many, never stepper counts", async () => {
  const client = await testTastik({
    lists: [
      {
        name: "Trip costs",
        kind: "calculator",
        items: [
          { name: "Hotel", amount: 420 },
          { name: "Train", count: 2, amount: 35, done: true },
          { name: "Refund", amount: -12 },
          { name: "Lunch", count: 3, amount: 10 },
        ],
      },
      {
        name: "Barbecue",
        kind: "multi",
        items: [
          { name: "Sausages", kind: "stepper", count: 6 },
          { name: "Charcoal", kind: "calculator", amount: 10 },
        ],
      },
    ],
  });
  const [trip, barbecue] = await client.listLists();
  expect(listTotal((await client.getList(trip!.id)).items)).toBe(438);
  expect(listTotal((await client.getList(barbecue!.id)).items)).toBe(10);
  expect(tickedTotal((await client.getList(trip!.id)).items)).toBe(70);
  expect(tickedTotal((await client.getList(barbecue!.id)).items)).toBeUndefined();
});

test("shows rows in the chosen order, hiding completed ones when asked", async () => {
  const client = await testTastik({
    lists: [
      {
        name: "Groceries",
        kind: "simple",
        items: [{ name: "eggs" }, { name: "Bread", done: true }, { name: "apples" }],
      },
    ],
  });
  const [list] = await client.listLists();
  const { items } = await client.getList(list!.id);
  const names = (preferences: Parameters<typeof visibleItems>[1]) =>
    visibleItems(items, preferences).map((item) => item.name);
  expect(names({ showCompleted: true, itemSort: { by: "manual", ascending: true } })).toEqual([
    "eggs",
    "Bread",
    "apples",
  ]);
  expect(names({ showCompleted: true, itemSort: { by: "name", ascending: false } })).toEqual([
    "eggs",
    "Bread",
    "apples",
  ]);
  expect(names({ showCompleted: false, itemSort: { by: "name", ascending: true } })).toEqual([
    "apples",
    "eggs",
  ]);
  expect(names({ showCompleted: true, itemSort: { by: "manual", ascending: false } })).toEqual([
    "apples",
    "Bread",
    "eggs",
  ]);
});

test("groups items by tag name, with untagged ones last, and filters by a tag", async () => {
  const client = await testTastik({
    lists: [
      { name: "Chores", kind: "simple", items: [{ name: "A" }, { name: "B" }, { name: "C" }] },
    ],
  });
  const [list] = await client.listLists();
  const home = await client.createTag(list!.id, { id: client.newId(), name: "home" });
  const garden = await client.createTag(list!.id, { id: client.newId(), name: "Garden" });
  await client.createTag(list!.id, { id: client.newId(), name: "Unused" });
  const [a, b] = (await client.getList(list!.id)).items;
  await client.updateItem(list!.id, a!.id, { tagId: home.id, version: a!.version });
  await client.updateItem(list!.id, b!.id, { tagId: garden.id, version: b!.version });
  const { items, tags } = await client.getList(list!.id);
  expect(
    tagSections(items, tags).map((section) => [
      section.tag?.name ?? null,
      section.items.map((item) => item.name),
    ]),
  ).toEqual([
    ["Garden", ["B"]],
    ["home", ["A"]],
    [null, ["C"]],
  ]);
  expect(taggedWith(items, home.id).map((item) => item.name)).toEqual(["A"]);
  expect(taggedWith(items, undefined)).toHaveLength(3);
});

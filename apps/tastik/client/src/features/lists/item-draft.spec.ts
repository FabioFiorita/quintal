import type { Item } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { itemChangesFrom, itemDraft } from "./item-draft.ts";

const eggs: Item = {
  id: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e01",
  listId: "4b8f7d3e-0d6a-4c51-9f61-6f0f2a1d9e02",
  name: "Eggs",
  notes: "Free range\nThe big box",
  url: "https://www.example.com/eggs",
  tagId: null,
  addedBy: null,
  version: 3,
  kind: "stepper",
  done: false,
  count: 12,
  step: 6,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

function changes(typed: Partial<ReturnType<typeof itemDraft>>) {
  return itemChangesFrom(eggs, { ...itemDraft(eggs), ...typed }).data;
}

describe("what an item's form sends", () => {
  test("only what changed, with the version it was read at when that matters", () => {
    expect(changes({})).toEqual({});
    expect(changes({ name: " Eggs " })).toEqual({});
    expect(changes({ count: 11 })).toEqual({ count: 11 });
    expect(changes({ name: "Brown eggs", count: 11 })).toEqual({
      name: "Brown eggs",
      count: 11,
      version: 3,
    });
  });

  test("only the values of the kind the item changes to", () => {
    expect(changes({ kind: "calculator", count: 11, step: 2, amount: 4.5 })).toEqual({
      kind: "calculator",
      count: 11,
      amount: 4.5,
      version: 3,
    });
  });

  test("a web address, or none when the field is emptied", () => {
    expect(changes({ url: " https://example.com/x " })).toEqual({
      url: "https://example.com/x",
      version: 3,
    });
    expect(changes({ url: " " })).toEqual({ url: null, version: 3 });
    expect(changes({ url: "ftp://x" })).toBeUndefined();
    expect(changes({ url: "example.com" })).toBeUndefined();
  });

  test("nothing while a number is missing or out of range", () => {
    const read = itemChangesFrom(eggs, { ...itemDraft(eggs), count: null, step: 0 });
    expect(read.error?.issues.map(({ path }) => path[0])).toEqual(["count", "step"]);
  });
});

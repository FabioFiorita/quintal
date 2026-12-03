import { describe, expect, test } from "vitest";
import { placement } from "./manual-order.ts";

describe("placing a dragged item in the stored order", () => {
  const stored = ["a", "b", "c", "d"];

  test("puts it in front of the item that now follows it", () => {
    expect(placement(stored, stored, ["c", "a", "b", "d"], true)).toEqual({
      itemId: "c",
      move: { before: "a" },
    });
    expect(placement(stored, stored, ["b", "a", "c", "d"], true)).toEqual({
      itemId: "b",
      move: { before: "a" },
    });
  });

  test("sends it to the end when it lands last", () => {
    expect(placement(stored, stored, ["b", "c", "d", "a"], true)).toEqual({
      itemId: "a",
      move: { before: null },
    });
  });

  test("keeps it right after its new neighbour when items in between are hidden", () => {
    expect(placement(stored, ["a", "b", "d"], ["b", "d", "a"], true)).toEqual({
      itemId: "a",
      move: { before: null },
    });
    expect(placement(stored, ["a", "b", "c"], ["b", "c", "a"], true)).toEqual({
      itemId: "a",
      move: { before: "d" },
    });
  });

  test("reads a bottom-first view upside down", () => {
    const shown = ["d", "c", "b", "a"];
    expect(placement(stored, shown, ["d", "c", "a", "b"], false)).toEqual({
      itemId: "b",
      move: { before: "a" },
    });
    expect(placement(stored, shown, ["a", "d", "c", "b"], false)).toEqual({
      itemId: "a",
      move: { before: null },
    });
  });

  test("ignores an order that didn't change", () => {
    expect(placement(stored, stored, stored, true)).toBeUndefined();
  });
});

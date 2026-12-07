import { expect, test } from "vitest";
import { partsDrawnAt } from "./drawn-in-turn.ts";

test("draws the first part at once, then one more each interval, and stops at the last", () => {
  const from = 1_000;
  const drawn = (now: number) => partsDrawnAt({ parts: 5, every: 300, from }, now);
  expect(
    [from, from + 299, from + 300, from + 900, from + 1_200, from + 60_000].map(drawn),
  ).toEqual([1, 1, 2, 4, 5, 5]);
});

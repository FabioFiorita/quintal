import { expect, test } from "vitest";
import { blisterRows } from "@capshug/contracts";

test("MED-1: packs up to 25 bubbles use rows of 5", () => {
  expect(blisterRows(10)).toEqual([[5], [5]]);
  expect(blisterRows(15)).toEqual([[5], [5], [5]]);
  expect(blisterRows(20)).toEqual([[5], [5], [5], [5]]);
  expect(blisterRows(25)).toEqual([[5], [5], [5], [5], [5]]);
  expect(blisterRows(7)).toEqual([[5], [2]]);
  expect(blisterRows(0)).toEqual([]);
});

test("MED-1: bigger packs use rows of 10, split after the fifth bubble", () => {
  expect(blisterRows(30)).toEqual([
    [5, 5],
    [5, 5],
    [5, 5],
  ]);
  expect(blisterRows(28)).toEqual([
    [5, 5],
    [5, 5],
    [5, 3],
  ]);
  expect(blisterRows(32)).toEqual([[5, 5], [5, 5], [5, 5], [2]]);
  expect(blisterRows(60)).toHaveLength(6);
});

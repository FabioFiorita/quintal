import { expect, test } from "vitest";
import { packOf } from "./pack.ts";

test("MED-1: a counted medicine shows one bubble per unit, popped as doses go", () => {
  expect(packOf({ stock: 10, boxSize: 10, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 10,
    popped: 0,
    extraBoxes: 0,
  });
  expect(packOf({ stock: 9, boxSize: 10, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 9,
    popped: 1,
    extraBoxes: 0,
  });
});

test("MED-1: 14 left from a box of 30 is a box of 30 with 16 popped, in rows of 5 and 5", () => {
  expect(packOf({ stock: 14, boxSize: 30, unit: "count" })).toEqual({
    kind: "bubbles",
    full: 14,
    popped: 16,
    rows: [
      [5, 5],
      [5, 5],
      [5, 5],
    ],
    extraBoxes: 0,
  });
});

test("MED-1: 44 with boxes of 30 is the open box of 14 and one more box", () => {
  expect(packOf({ stock: 44, boxSize: 30, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 14,
    popped: 16,
    extraBoxes: 1,
  });
  expect(packOf({ stock: 60, boxSize: 30, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 30,
    popped: 0,
    extraBoxes: 1,
  });
  expect(packOf({ stock: 95, boxSize: 30, unit: "count" })).toMatchObject({
    full: 5,
    extraBoxes: 3,
  });
});

test("a medicine with no box size shows what it has as a full pack", () => {
  expect(packOf({ stock: 12, boxSize: null, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 12,
    popped: 0,
    extraBoxes: 0,
  });
});

test("a half-taken pill still holds a full bubble", () => {
  expect(packOf({ stock: 8.5, boxSize: 10, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 9,
    popped: 1,
    extraBoxes: 0,
  });
});

test("MED-4: mL, g, puffs and boxes over 60 show a level for the open box instead", () => {
  expect(packOf({ stock: 95, boxSize: 100, unit: "ml" })).toEqual({
    kind: "level",
    fraction: 0.95,
    extraBoxes: 0,
  });
  expect(packOf({ stock: 15, boxSize: 30, unit: "g" })).toEqual({
    kind: "level",
    fraction: 0.5,
    extraBoxes: 0,
  });
  expect(packOf({ stock: 150, boxSize: 100, unit: "ml" })).toEqual({
    kind: "level",
    fraction: 0.5,
    extraBoxes: 1,
  });
  expect(packOf({ stock: 200, boxSize: 200, unit: "puff" })).toMatchObject({ kind: "level" });
  expect(packOf({ stock: 60, boxSize: 60, unit: "count" })).toMatchObject({ kind: "bubbles" });
  expect(packOf({ stock: 50, boxSize: 61, unit: "count" })).toMatchObject({ kind: "level" });
});

test("STK-7: no stock means not counting, and an empty pack is an empty level", () => {
  expect(packOf({ stock: null, boxSize: null, unit: "count" })).toEqual({ kind: "uncounted" });
  expect(packOf({ stock: 0, boxSize: null, unit: "count" })).toEqual({
    kind: "level",
    fraction: 0,
    extraBoxes: 0,
  });
  expect(packOf({ stock: 0, boxSize: 30, unit: "count" })).toMatchObject({
    kind: "bubbles",
    full: 0,
    popped: 30,
    extraBoxes: 0,
  });
});

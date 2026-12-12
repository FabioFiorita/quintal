import { expect, test } from "vitest";
import { packOf } from "./pack.ts";

test("MED-1: a counted medicine shows one bubble per unit, popped as doses go", () => {
  expect(packOf({ stock: 10, boxSize: 10, unit: "count" })).toEqual({
    kind: "bubbles",
    full: 10,
    popped: 0,
  });
  expect(packOf({ stock: 9, boxSize: 10, unit: "count" })).toEqual({
    kind: "bubbles",
    full: 9,
    popped: 1,
  });
});

test("a half-taken pill still holds a full bubble", () => {
  expect(packOf({ stock: 8.5, boxSize: 10, unit: "count" })).toEqual({
    kind: "bubbles",
    full: 9,
    popped: 1,
  });
});

test("MED-4: mL, g, puffs and packs over 60 show a level instead", () => {
  expect(packOf({ stock: 95, boxSize: 100, unit: "ml" })).toEqual({
    kind: "level",
    fraction: 0.95,
  });
  expect(packOf({ stock: 15, boxSize: 30, unit: "g" })).toEqual({ kind: "level", fraction: 0.5 });
  expect(packOf({ stock: 200, boxSize: 200, unit: "puff" })).toMatchObject({ kind: "level" });
  expect(packOf({ stock: 60, boxSize: 60, unit: "count" })).toMatchObject({ kind: "bubbles" });
  expect(packOf({ stock: 50, boxSize: 61, unit: "count" })).toMatchObject({ kind: "level" });
});

test("STK-7: no stock means not counting, and an empty pack is an empty level", () => {
  expect(packOf({ stock: null, boxSize: null, unit: "count" })).toEqual({ kind: "uncounted" });
  expect(packOf({ stock: 0, boxSize: 0, unit: "count" })).toEqual({ kind: "level", fraction: 0 });
  expect(packOf({ stock: 0, boxSize: 30, unit: "count" })).toEqual({
    kind: "bubbles",
    full: 0,
    popped: 30,
  });
});

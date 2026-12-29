import { expect, test } from "vitest";
import { rowsOf } from "./rows.ts";

const shown = (text: string, columns: number) =>
  rowsOf(text, columns).map(({ from, to, indent }) => " ".repeat(indent) + text.slice(from, to));

test("a long line continues under itself, broken where code allows it", () => {
  expect(shown("  return seats.hold(seatId, { orderId, until });", 30)).toEqual([
    "  return seats.hold(seatId, { ",
    "      orderId, until });",
  ]);
  expect(shown("short", 30)).toEqual(["short"]);
  expect(shown("", 30)).toEqual([""]);
});

test("a word longer than the screen is cut, and nothing is lost", () => {
  const word = "a".repeat(95);
  expect(shown(word, 40).map((row) => row.length)).toEqual([40, 40, 23]);
});

test("a tab takes the room it is drawn with", () => {
  expect(shown("\t\tcall(one, two)", 20)).toEqual(["\t\tcall(one, ", "          two)"]);
});

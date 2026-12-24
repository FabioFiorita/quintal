import { expect, test } from "vitest";
import { numberMeanings, readNumber, writeNumber } from "./numbers.ts";

const locales = ["en", "pt-BR"] as const;

test.each([
  ["0,125", 0.125],
  ["0.125", 0.125],
  [",5", 0.5],
  ["12,50", 12.5],
  ["1000", 1000],
  ["1 200", 1200],
  ["1.234,56", 1234.56],
  ["1,234.56", 1234.56],
  ["1.234.567", 1_234_567],
  ["1000,125", 1000.125],
])("%s is the same number whatever the app's language", (text, value) => {
  for (const locale of locales) expect(readNumber(text, locale)).toBe(value);
});

test("a number that can mean two things is asked about, never guessed", () => {
  for (const locale of locales) {
    for (const text of ["1.500", "1,500"]) {
      expect(numberMeanings(text, locale)).toEqual([1500, 1.5]);
      expect(readNumber(text, locale)).toBeNull();
    }
  }
  expect(numberMeanings("1.125", "pt-BR")).toEqual([1125, 1.125]);
  expect(numberMeanings("1,125", "en")).toEqual([1125, 1.125]);
});

test("a field reads back every number the app writes in it", () => {
  for (const locale of locales) {
    for (let thousandths = 0; thousandths <= 12_000; thousandths += 1) {
      const value = thousandths / 1000;
      expect(readNumber(writeNumber(value, locale), locale)).toBe(value);
    }
    expect(readNumber(writeNumber(1_234_567.891, locale), locale)).toBe(1_234_567.891);
  }
});

test.each(["", " ", "ten", "1,2,3", "1.23.456", "1 5", "12,", ".", "1,5 mg", "-3"])(
  "%j is refused",
  (text) => {
    for (const locale of locales) expect(numberMeanings(text, locale)).toEqual([]);
  },
);

test("a minus sign counts only where the field takes one", () => {
  expect(readNumber("-3.5", "en", { signed: true })).toBe(-3.5);
  expect(readNumber("−40", "en", { signed: true })).toBe(-40);
  expect(numberMeanings("-1,500", "en", { signed: true })).toEqual([-1500, -1.5]);
});

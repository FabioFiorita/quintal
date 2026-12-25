import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import type { Medicine } from "@capshug/contracts";
import { doseAmountText, leftText, pausedText, quantityText, stockWords } from "./wording.ts";

const inhaler = { form: "inhaler", unit: "puff" } as const;

test("one puff, drop or spray reads in the singular", () => {
  const en = translator("en");
  const pt = translator("pt-BR");
  expect(leftText(en, "en", 1, inhaler)).toBe("1 puff left");
  expect(quantityText(en, "en", 1, "drop")).toBe("1 drop");
  expect(leftText(pt, "pt-BR", 1, inhaler)).toBe("1 jato");
  expect(quantityText(pt, "pt-BR", 1, "spray")).toBe("1 borrifada");
});

test("other amounts keep the plural, and measured units never change", () => {
  const en = translator("en");
  expect(leftText(en, "en", 200, inhaler)).toBe("200 puffs left");
  expect(leftText(en, "en", 0, { form: "drops", unit: "drop" })).toBe("0 drops left");
  expect(quantityText(en, "en", 1, "ml")).toBe("1 mL");
});

test("a dose reads with every decimal it was saved with, while the stock left stops at two", () => {
  const en = translator("en");
  const vial = { form: "injection", unit: "ml" } as const;
  expect(doseAmountText(en, "en", 0.375, vial)).toBe("0.375 mL");
  expect(doseAmountText(translator("pt-BR"), "pt-BR", 0.375, vial)).toBe("0,375 mL");
  expect(doseAmountText(en, "en", 0.004, vial)).toBe("0.004 mL");
  expect(leftText(en, "en", 29.667, { form: "pill", unit: "count" })).toBe("29.67 pills left");
});

test("a pack paused until a date says when it resumes, with the time unless it's the start of a day", () => {
  const en = translator("en");
  const pt = translator("pt-BR");
  const morning = new Date(2026, 11, 5, 21, 30).toISOString();
  const wholeDay = new Date(2026, 11, 5).toISOString();
  expect(pausedText(en, "en", false, null)).toBe("Paused");
  expect(pausedText(en, "en", false, wholeDay)).toBe("Paused until Dec 5");
  expect(pausedText(pt, "pt-BR", true, wholeDay)).toBe("Pausado até 5 de dez.");
  expect(pausedText(en, "en", false, morning)).toMatch(/^Paused until Dec 5 at 9:30\sPM$/);
  expect(pausedText(en, "en", true, morning)).toBe("Paused until Dec 5 at 21:30");
  expect(pausedText(pt, "pt-BR", true, morning)).toBe("Pausado até 5 de dez. às 21:30");
  expect(pausedText(pt, "pt-BR", false, morning)).toMatch(/^Pausado até 5 de dez\. às 0?9:30\sPM$/);
});

function medicine(fields: Partial<Medicine>): Medicine {
  return {
    name: "Losartana",
    form: "pill",
    unit: "count",
    stock: 24,
    boxSize: 30,
    schedules: [],
    status: "active",
    ...fields,
  } as Medicine;
}

test("MED-1: the amount left reads in words with its unit, out of the box when one is open", () => {
  const en = translator("en");
  const pt = translator("pt-BR");
  expect(stockWords(en, "en", medicine({})).amount).toBe("24 of 30 pills left");
  expect(stockWords(pt, "pt-BR", medicine({})).amount).toBe("24 de 30 comprimidos");
  expect(stockWords(en, "en", medicine({ form: "capsule", stock: 1, boxSize: 20 })).amount).toBe(
    "1 of 20 capsules left",
  );
  expect(
    stockWords(en, "en", medicine({ form: "liquid", unit: "ml", stock: 95, boxSize: 100 })).amount,
  ).toBe("95 of 100 mL left");
  expect(
    stockWords(pt, "pt-BR", medicine({ form: "drops", unit: "drop", stock: 180, boxSize: 200 }))
      .amount,
  ).toBe("180 de 200 gotas");
  expect(stockWords(en, "en", medicine({ form: "injection", stock: 3, boxSize: 4 })).amount).toBe(
    "3 of 4 injections left",
  );
});

test("MED-1: with boxes put away, or no box size, the amount is the whole stock", () => {
  const en = translator("en");
  const pt = translator("pt-BR");
  expect(stockWords(en, "en", medicine({ stock: 75 })).amount).toBe("75 pills left");
  expect(stockWords(pt, "pt-BR", medicine({ stock: 75 })).amount).toBe("75 comprimidos");
  expect(stockWords(en, "en", medicine({ stock: 12, boxSize: null })).amount).toBe("12 pills left");
  expect(stockWords(en, "en", medicine({ form: "drops", stock: 1, boxSize: null })).amount).toBe(
    "1 unit left",
  );
});

test("MED-1: an empty pack and an uncounted one say so instead of a number", () => {
  const en = translator("en");
  expect(stockWords(en, "en", medicine({ stock: 0 }))).toEqual({
    amount: "Out of stock",
    notes: [],
  });
  expect(stockWords(en, "en", medicine({ stock: null, boxSize: null }))).toEqual({
    amount: null,
    notes: ["Not counting"],
  });
});

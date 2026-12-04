import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { leftText, pausedText, quantityText } from "./wording.ts";

test("one puff, drop or spray reads in the singular", () => {
  const en = translator("en");
  const pt = translator("pt-BR");
  expect(leftText(en, "en", 1, "puff")).toBe("1 puff left");
  expect(quantityText(en, "en", 1, "drop")).toBe("1 drop");
  expect(leftText(pt, "pt-BR", 1, "puff")).toBe("Estoque: 1 jato");
  expect(quantityText(pt, "pt-BR", 1, "spray")).toBe("1 borrifada");
});

test("other amounts keep the plural, and measured units never change", () => {
  const en = translator("en");
  expect(leftText(en, "en", 200, "puff")).toBe("200 puffs left");
  expect(leftText(en, "en", 0, "drop")).toBe("0 drops left");
  expect(quantityText(en, "en", 1, "ml")).toBe("1 mL");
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

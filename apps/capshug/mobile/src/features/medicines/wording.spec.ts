import { amountWords } from "@capshug/i18n/medicine-words";
import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { leftText, pausedText } from "./wording.ts";

test("a dose reads with every decimal it was saved with, while the stock left stops at two", () => {
  const en = translator("en");
  const vial = { form: "injection", unit: "ml" } as const;
  expect(amountWords(en, "en", 0.375, vial)).toBe("0.375 mL");
  expect(amountWords(translator("pt-BR"), "pt-BR", 0.375, vial)).toBe("0,375 mL");
  expect(amountWords(en, "en", 0.004, vial)).toBe("0.004 mL");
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

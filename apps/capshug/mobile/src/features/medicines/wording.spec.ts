import { translator } from "@capshug/i18n";
import { expect, test } from "vitest";
import { leftText, quantityText } from "./wording.ts";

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

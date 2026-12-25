import { expect, test } from "vitest";
import { localeFrom, pickLocale } from "./locales.ts";

test("picks the first language a person asks for that we have, and English otherwise", () => {
  expect(pickLocale(["pt-PT", "en-US"])).toBe("pt-BR");
  expect(pickLocale(["fr-FR", "en-GB", "pt"])).toBe("en");
  expect(pickLocale(["de-DE"])).toBe("en");
  expect(localeFrom("es-ES,es;q=0.9,pt-BR;q=0.8, en;q=0.7")).toBe("pt-BR");
  expect(localeFrom("pt;q=0.9")).toBe("pt-BR");
  expect(localeFrom(null)).toBe("en");
});

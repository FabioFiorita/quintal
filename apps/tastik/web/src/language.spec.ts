import { expect, test } from "vitest";
import { preferredLocale } from "./language.tsx";

test("picks Portuguese for any Portuguese browser and English otherwise", () => {
  expect(preferredLocale(["pt-BR", "en"])).toBe("pt-BR");
  expect(preferredLocale(["pt"])).toBe("pt-BR");
  expect(preferredLocale(["fr-FR", "en-GB"])).toBe("en");
  expect(preferredLocale(["de"])).toBe("en");
  expect(preferredLocale([])).toBe("en");
});

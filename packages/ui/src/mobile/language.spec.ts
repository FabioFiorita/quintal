import { expect, test } from "vitest";
import { pickLocale } from "./language.tsx";

test("picks Brazilian Portuguese for any Portuguese device language and English otherwise", () => {
  expect(pickLocale(["pt-BR"])).toBe("pt-BR");
  expect(pickLocale(["pt-PT", "en-US"])).toBe("pt-BR");
  expect(pickLocale(["en-GB"])).toBe("en");
  expect(pickLocale(["de-DE", "pt-BR"])).toBe("pt-BR");
  expect(pickLocale(["de-DE"])).toBe("en");
});

import { expect, test } from "vitest";
import { priceField, readPriceCents } from "./amounts.ts";

test("STK-4: reads a price into cents and writes the last one back in the field", () => {
  expect(readPriceCents("24,90", "pt-BR")).toBe(2490);
  expect(readPriceCents("24.9", "pt-BR")).toBe(2490);
  expect(readPriceCents("R$ 24", "pt-BR")).toBeNull();
  expect(priceField(2490, "pt-BR")).toBe("24,90");
  expect(priceField(2490, "en")).toBe("24.90");
});

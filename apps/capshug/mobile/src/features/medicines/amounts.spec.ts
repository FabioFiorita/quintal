import { expect, test } from "vitest";
import { priceField, readAdded, readDose, readPriceCents, readStock } from "./amounts.ts";

test("STK-4: reads a price into cents and writes the last one back in the field", () => {
  expect(readPriceCents("24,90", "pt-BR")).toBe(2490);
  expect(readPriceCents("24.9", "pt-BR")).toBe(2490);
  expect(readPriceCents("R$ 24", "pt-BR")).toBeNull();
  expect(priceField(2490, "pt-BR")).toBe("24,90");
  expect(priceField(2490, "en")).toBe("24.90");
});

test("reads only the amounts the server accepts", () => {
  expect(readDose("1,5", "pt-BR")).toBe(1.5);
  expect(["0", "5000", "two"].map((text) => readDose(text, "en"))).toEqual([null, null, null]);
  expect(["0", "100001"].map((text) => readAdded(text, "en"))).toEqual([null, null]);
  expect(["0", "100001"].map((text) => readStock(text, "en"))).toEqual([0, null]);
});

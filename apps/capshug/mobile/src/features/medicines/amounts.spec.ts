import { expect, test } from "vitest";
import { formatAmount, formatPrice, priceField, readPriceCents } from "./amounts.ts";

test("STK-4: reads a price into cents and writes the last one back in the field", () => {
  expect(readPriceCents("24,90", "pt-BR")).toBe(2490);
  expect(readPriceCents("24.9", "pt-BR")).toBe(2490);
  expect(readPriceCents("R$ 24", "pt-BR")).toBeNull();
  expect(priceField(2490, "pt-BR")).toBe("24,90");
  expect(priceField(2490, "en")).toBe("24.90");
});

test("STK-5: writes the price in its own currency", () => {
  expect(formatPrice(2490, "BRL", "pt-BR")).toBe("R$\u00a024,90");
  expect(formatPrice(1999, "USD", "en")).toBe("$19.99");
  expect(formatAmount(9.5, "pt-BR")).toBe("9,5");
});

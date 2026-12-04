import { expect, test } from "vitest";
import {
  amountField,
  formatAmount,
  formatPrice,
  priceField,
  readAmount,
  readPriceCents,
} from "./amounts.ts";

test("reads amounts typed with a comma or a dot", () => {
  expect(readAmount("30")).toBe(30);
  expect(readAmount(" 2,5 ")).toBe(2.5);
  expect(readAmount("2.5")).toBe(2.5);
  expect(readAmount("")).toBeNull();
  expect(readAmount("-3")).toBeNull();
  expect(readAmount("ten")).toBeNull();
});

test("STK-4: reads a price into cents and writes the last one back in the field", () => {
  expect(readPriceCents("24,90")).toBe(2490);
  expect(readPriceCents("24.9")).toBe(2490);
  expect(readPriceCents("R$ 24")).toBeNull();
  expect(priceField(2490, "pt-BR")).toBe("24,90");
  expect(priceField(2490, "en")).toBe("24.90");
});

test("STK-5: writes the price in its own currency", () => {
  expect(formatPrice(2490, "BRL", "pt-BR")).toBe("R$\u00a024,90");
  expect(formatPrice(1999, "USD", "en")).toBe("$19.99");
  expect(formatAmount(9.5, "pt-BR")).toBe("9,5");
});

test("STK-6: fills the count in a form the field reads back", () => {
  expect(amountField(1000.5, "pt-BR")).toBe("1000,5");
  expect(readAmount(amountField(1000.5, "pt-BR"))).toBe(1000.5);
  expect(formatAmount(1000, "en")).toBe("1,000");
});

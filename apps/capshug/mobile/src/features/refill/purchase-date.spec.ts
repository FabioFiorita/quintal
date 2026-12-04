import { expect, test } from "vitest";
import { dateField, purchasedAt, readDate } from "./purchase-date.ts";

test("STK-4: writes and reads the purchase date in each language's order", () => {
  expect(dateField("2026-12-04", "en")).toBe("12/04/2026");
  expect(dateField("2026-12-04", "pt-BR")).toBe("04/12/2026");
  expect(readDate("12/04/2026", "en")).toBe("2026-12-04");
  expect(readDate("4/12/2026", "pt-BR")).toBe("2026-12-04");
  expect(readDate("4-12-2026", "pt-BR")).toBe("2026-12-04");
});

test("refuses a date that doesn't exist or isn't a date", () => {
  expect(readDate("31/02/2026", "pt-BR")).toBeNull();
  expect(readDate("yesterday", "en")).toBeNull();
  expect(readDate("12/04/26", "en")).toBeNull();
});

test("a purchase today is recorded now, and an earlier one on that day", () => {
  expect(purchasedAt("2026-12-04", "2026-12-04")).toBeUndefined();
  expect(purchasedAt("2026-12-01", "2026-12-04")).toMatch(/^2026-12-0[12]T/);
});

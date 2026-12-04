import { expect, test } from "vitest";
import { purchasedAt } from "./purchased-at.ts";

test("STK-4: a purchase today is recorded now, and an earlier one on that day", () => {
  expect(purchasedAt("2026-12-04", "2026-12-04")).toBeUndefined();
  expect(purchasedAt("2026-12-01", "2026-12-04")).toMatch(/^2026-12-0[12]T/);
});

import { expect, test } from "vitest";
import { toThousandths } from "./to-thousandths.pure.ts";

test("an amount keeps three decimals", () => {
  expect(toThousandths(0.1 + 0.2)).toBe(0.3);
  expect(toThousandths(1.0005)).toBe(1.001);
  expect(toThousandths(-0.25)).toBe(-0.25);
});

import { TastikApiError } from "@tastik/client";
import type { Translate } from "@tastik/i18n";
import { expect, test } from "vitest";
import { parseAmount, parseQuantity, problemMessage } from "./problems.ts";

test("reads amounts typed with a comma, a dot, a minus or a minus sign", () => {
  expect(parseAmount("12,50")).toBe(12.5);
  expect(parseAmount("-3.5")).toBe(-3.5);
  expect(parseAmount("−40")).toBe(-40);
  expect(parseAmount("1 200")).toBe(1200);
  expect(parseAmount("abc")).toBeUndefined();
  expect(parseAmount("")).toBeUndefined();
});

test("accepts whole numbers inside the allowed range only", () => {
  expect(parseQuantity("6", { min: 0, max: 1000 })).toBe(6);
  expect(parseQuantity("1,5", { min: 0, max: 10 })).toBe(1.5);
  expect(parseQuantity("0", { min: 0, max: 1000, aboveZero: true })).toBeUndefined();
  expect(parseQuantity("-1", { min: 0, max: 10 })).toBeUndefined();
});

test("a change that didn't save says so, unless the server named why", () => {
  const t = ((key: string) => key) as unknown as Translate;
  const saving = (error: unknown) => problemMessage(t, error, "lists.saveFailure");
  expect(saving(new TypeError("Network request failed"))).toBe("lists.saveFailure");
  expect(saving(new TastikApiError(500, { error: "some_future_code" } as never))).toBe(
    "lists.saveFailure",
  );
  expect(saving(new TastikApiError(429, { error: "too_many_changes" } as never))).toBe(
    "lists.tooManyChanges",
  );
});

import { expect, expectTypeOf, test } from "vitest";
import { productErrors } from "./errors.ts";

type Refusal =
  | { readonly error: "list_not_found" | "invalid_input" }
  | { readonly error: "ai_limit_reached"; readonly resetsAt: string };

const { ApiError, OfflineError, refusal, refusedWith } = productErrors<Refusal>("Notes");

test("a refusal says which of the product's codes the server answered with", () => {
  const limit = new ApiError(429, { error: "ai_limit_reached", resetsAt: "2026-12-25" });
  expect(refusedWith(limit, "ai_limit_reached")).toBe(true);
  expect(refusedWith(limit, "list_not_found", "ai_limit_reached")).toBe(true);
  expect(refusedWith(limit, "list_not_found")).toBe(false);
  expect(refusal(limit)).toEqual({ error: "ai_limit_reached", resetsAt: "2026-12-25" });
  expectTypeOf(refusedWith).parameter(1).toEqualTypeOf<Refusal["error"]>();
});

test.each([new OfflineError(), new TypeError("Failed to fetch"), null, undefined])(
  "%s is not a refusal",
  (error) => {
    expect(refusedWith(error, "list_not_found")).toBe(false);
    expect(refusal(error)).toBeUndefined();
  },
);

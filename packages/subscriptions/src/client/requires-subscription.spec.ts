import { productErrors } from "@quintal/api/client";
import { expect, test } from "vitest";
import { requiresSubscription } from "./requires-subscription.ts";

const { ApiError, OfflineError } = productErrors("Notes");

test("only the server's word that a plan is needed opens the paywall", () => {
  expect(requiresSubscription(new ApiError(402, { error: "subscription_required" }))).toBe(true);
  expect(requiresSubscription(new ApiError(402, { error: "owner_subscription_required" }))).toBe(
    false,
  );
  expect(requiresSubscription(new OfflineError())).toBe(false);
});

import { TastikApiError } from "@tastik/client";

type SaveFailure =
  | "lists.limitReached"
  | "list.itemLimitReached"
  | "lists.tooManyChanges"
  | "list.itemChanged"
  | "subscription.checkFailed"
  | "lists.saveFailure";

const messages: Partial<Record<string, SaveFailure>> = {
  list_limit_reached: "lists.limitReached",
  item_limit_reached: "list.itemLimitReached",
  too_many_changes: "lists.tooManyChanges",
  item_changed: "list.itemChanged",
  subscription_check_failed: "subscription.checkFailed",
};

export function saveFailure(error: unknown): SaveFailure {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  return (code && messages[code]) ?? "lists.saveFailure";
}

export function checkFailure(error: unknown): "subscription.checkFailed" | "signIn.failure" {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  return code === "subscription_check_failed" ? "subscription.checkFailed" : "signIn.failure";
}

export function loadFailure<Fallback extends "lists.loadFailure" | "list.loadFailure">(
  error: unknown,
  fallback: Fallback,
): Fallback | "subscription.checkFailed" {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  return code === "subscription_check_failed" ? "subscription.checkFailed" : fallback;
}

import { TastikApiError, TastikOfflineError } from "@tastik/client";
import { resetDays, type Locale, type Translate } from "@tastik/i18n";

type SaveFailure =
  | "lists.limitReached"
  | "list.itemLimitReached"
  | "lists.tooManyChanges"
  | "list.itemChanged"
  | "tags.nameTaken"
  | "tags.limitReached"
  | "subscription.checkFailed"
  | "offline.needsConnection"
  | `sharing.error.${SharingError}`
  | "lists.saveFailure";

const sharingErrors = [
  "forbidden",
  "email_not_verified",
  "already_on_list",
  "collaborator_limit_reached",
  "invitation_not_found",
  "collaborator_not_found",
  "owner_subscription_required",
] as const;

type SharingError = (typeof sharingErrors)[number];

const messages: Partial<Record<string, SaveFailure>> = {
  list_limit_reached: "lists.limitReached",
  item_limit_reached: "list.itemLimitReached",
  too_many_changes: "lists.tooManyChanges",
  item_changed: "list.itemChanged",
  tag_name_taken: "tags.nameTaken",
  tag_limit_reached: "tags.limitReached",
  subscription_check_failed: "subscription.checkFailed",
  ...Object.fromEntries(sharingErrors.map((code) => [code, `sharing.error.${code}` as const])),
};

export function saveFailure(error: unknown): SaveFailure {
  if (error instanceof TastikOfflineError) return "offline.needsConnection";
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

export function aiFailure(
  t: Translate,
  locale: Locale,
  error: unknown,
  modelFailed:
    | "lists.describeFailed"
    | "listChat.failed"
    | "organize.failed"
    | "lists.saveFailure" = "lists.saveFailure",
): string {
  const body = error instanceof TastikApiError ? error.body : undefined;
  if (body?.error === "ai_limit_reached") {
    return t("ai.limitReached", { date: resetDays(locale)(body.resetsAt) });
  }
  if (body?.error === "ai_failed") return t(modelFailed);
  return t(saveFailure(error));
}

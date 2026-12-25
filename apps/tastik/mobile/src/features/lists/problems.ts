import { accountProblem } from "@quintal/auth/client";
import { dayAndMonth } from "@quintal/i18n/days";
import { requiresSubscription } from "@quintal/subscriptions/client";
import { refusal } from "@tastik/client";
import { nameSchema, type ApiErrorCode } from "@tastik/contracts";
import { type Locale, type Translate, type TranslationKey } from "@tastik/i18n";

const messages = {
  list_limit_reached: "lists.limitReached",
  item_limit_reached: "list.itemLimitReached",
  too_many_changes: "lists.tooManyChanges",
  list_not_found: "error.notFound",
  item_not_found: "error.itemNotFound",
  item_changed: "list.itemChanged",
  tag_name_taken: "tags.nameTaken",
  tag_limit_reached: "tags.limitReached",
  invalid_input: "lists.invalidName",
  subscription_required: "paywall.changeRequired",
  subscription_check_failed: "subscription.checkFailed",
  forbidden: "sharing.error.forbidden",
  email_not_verified: "sharing.error.email_not_verified",
  already_on_list: "sharing.error.already_on_list",
  collaborator_limit_reached: "sharing.error.collaborator_limit_reached",
  owner_subscription_required: "sharing.error.owner_subscription_required",
  invitation_not_found: "sharing.error.invitation_not_found",
  collaborator_not_found: "sharing.error.collaborator_not_found",
} as const satisfies Partial<Record<ApiErrorCode, TranslationKey>>;

function hasMessage(code: string): code is keyof typeof messages {
  return Object.hasOwn(messages, code);
}

export function problemMessage(
  t: Translate,
  error: unknown,
  fallback: "app.unexpectedError" | "lists.saveFailure" = "app.unexpectedError",
): string {
  const code = refusal(error)?.error;
  if (code !== undefined && hasMessage(code)) return t(messages[code]);
  const problem = accountProblem(error);
  return t(problem === "app.unexpectedError" ? fallback : problem);
}

export function changeProblem(
  t: Translate,
  error: unknown,
  fallback: "app.unexpectedError" | "lists.saveFailure" = "lists.saveFailure",
): string | undefined {
  if (error === undefined || error === null || requiresSubscription(error)) return undefined;
  return problemMessage(t, error, fallback);
}

export function aiProblemMessage(
  t: Translate,
  locale: Locale,
  error: unknown,
  modelFailed:
    | "lists.describeFailed"
    | "listChat.failed"
    | "organize.failed"
    | "lists.saveFailure" = "lists.saveFailure",
): string | undefined {
  const body = refusal(error);
  if (body?.error === "ai_limit_reached") {
    return t("ai.limitReached", { date: dayAndMonth(locale, body.resetsAt) });
  }
  if (body?.error === "ai_failed") return t(modelFailed);
  return changeProblem(t, error);
}

export function validName(value: string): string | undefined {
  const parsed = nameSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

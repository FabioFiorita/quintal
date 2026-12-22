import { TastikApiError, TastikOfflineError } from "@tastik/client";
import { limits, nameSchema, type ApiErrorCode } from "@tastik/contracts";
import { resetDays, type Locale, type Translate, type TranslationKey } from "@tastik/i18n";

const messages = {
  list_limit_reached: "lists.limitReached",
  item_limit_reached: "list.itemLimitReached",
  invalid_email: "signIn.error.invalid_email",
  invalid_password: "signIn.error.invalid_password",
  email_taken: "signIn.error.email_taken",
  wrong_email_or_password: "signIn.error.wrong_email_or_password",
  invalid_reset_link: "signIn.error.invalid_reset_link",
  wrong_password: "signIn.error.wrong_password",
  wrong_code: "signIn.error.wrong_code",
  sign_in_expired: "signIn.error.sign_in_expired",
  sign_in_method_taken: "signIn.error.sign_in_method_taken",
  too_many_requests: "signIn.error.too_many_requests",
  too_many_changes: "lists.tooManyChanges",
  not_signed_in: "error.notSignedIn",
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
  if (error instanceof TastikOfflineError) return t("offline.needsConnection");
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  return t(code !== undefined && hasMessage(code) ? messages[code] : fallback);
}

export function refusedForSubscription(error: unknown) {
  return error instanceof TastikApiError && error.body.error === "subscription_required";
}

export function changeProblem(
  t: Translate,
  error: unknown,
  fallback: "app.unexpectedError" | "lists.saveFailure" = "lists.saveFailure",
): string | undefined {
  if (error === undefined || error === null || refusedForSubscription(error)) return undefined;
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
  const body = error instanceof TastikApiError ? error.body : undefined;
  if (body?.error === "ai_limit_reached") {
    return t("ai.limitReached", { date: resetDays(locale)(body.resetsAt) });
  }
  if (body?.error === "ai_failed") return t(modelFailed);
  return changeProblem(t, error);
}

export function validName(value: string): string | undefined {
  const parsed = nameSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function parseAmount(value: string): number | undefined {
  const text = value.trim().replace(/−/g, "-").replace(/\s/g, "").replace(",", ".");
  if (!/^[-+]?\d*\.?\d+$/.test(text)) return undefined;
  const amount = Number(text);
  return Math.abs(amount) <= limits.amount ? amount : undefined;
}

export function parseQuantity(
  value: string,
  { min, max, aboveZero = false }: { min: number; max: number; aboveZero?: boolean },
): number | undefined {
  const text = value.trim().replace(",", ".");
  if (!/^\d*\.?\d+$/.test(text)) return undefined;
  const number = Math.round(Number(text) * 1000) / 1000;
  if (aboveZero && number <= 0) return undefined;
  return number >= min && number <= max ? number : undefined;
}

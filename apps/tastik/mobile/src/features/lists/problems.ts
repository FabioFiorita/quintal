import { TastikApiError, TastikOfflineError } from "@tastik/client";
import { limits, nameSchema } from "@tastik/contracts";
import { resetDays, type Locale, type Translate } from "@tastik/i18n";

export function problemMessage(
  t: Translate,
  error: unknown,
  fallback: "app.unexpectedError" | "lists.saveFailure" = "app.unexpectedError",
): string {
  if (error instanceof TastikOfflineError) return t("offline.needsConnection");
  if (!(error instanceof TastikApiError)) return t(fallback);
  switch (error.body.error) {
    case "list_limit_reached":
      return t("lists.limitReached");
    case "item_limit_reached":
      return t("list.itemLimitReached");
    case "invalid_email":
      return t("signIn.error.invalid_email");
    case "invalid_password":
      return t("signIn.error.invalid_password");
    case "email_taken":
      return t("signIn.error.email_taken");
    case "wrong_email_or_password":
      return t("signIn.error.wrong_email_or_password");
    case "invalid_reset_link":
      return t("signIn.error.invalid_reset_link");
    case "wrong_password":
      return t("signIn.error.wrong_password");
    case "wrong_code":
      return t("signIn.error.wrong_code");
    case "sign_in_expired":
      return t("signIn.error.sign_in_expired");
    case "sign_in_method_taken":
      return t("signIn.error.sign_in_method_taken");
    case "too_many_requests":
      return t("signIn.error.too_many_requests");
    case "too_many_changes":
      return t("lists.tooManyChanges");
    case "not_signed_in":
      return t("error.notSignedIn");
    case "list_not_found":
      return t("error.notFound");
    case "item_not_found":
      return t("error.itemNotFound");
    case "item_changed":
      return t("list.itemChanged");
    case "tag_name_taken":
      return t("tags.nameTaken");
    case "tag_limit_reached":
      return t("tags.limitReached");
    case "invalid_input":
      return t("lists.invalidName");
    case "subscription_required":
      return t("paywall.changeRequired");
    case "subscription_check_failed":
      return t("subscription.checkFailed");
    case "forbidden":
      return t("sharing.error.forbidden");
    case "email_not_verified":
      return t("sharing.error.email_not_verified");
    case "already_on_list":
      return t("sharing.error.already_on_list");
    case "collaborator_limit_reached":
      return t("sharing.error.collaborator_limit_reached");
    case "owner_subscription_required":
      return t("sharing.error.owner_subscription_required");
    case "invitation_not_found":
      return t("sharing.error.invitation_not_found");
    case "collaborator_not_found":
      return t("sharing.error.collaborator_not_found");
    default:
      return t(fallback);
  }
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
  modelFailed: "lists.describeFailed" | "lists.saveFailure" = "lists.saveFailure",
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

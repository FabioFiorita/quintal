import { CapshugApiError } from "@capshug/client";
import type { Translate } from "@capshug/i18n";

export function problemMessage(t: Translate, error: unknown): string {
  if (!(error instanceof CapshugApiError)) return t("app.unexpectedError");
  switch (error.body.error) {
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
    case "sign_in_method_in_use":
      return t("signIn.error.sign_in_method_in_use");
    case "too_many_requests":
      return t("signIn.error.too_many_requests");
    case "not_signed_in":
      return t("error.notSignedIn");
    case "subscription_required":
      return t("paywall.required");
    case "subscription_check_failed":
      return t("subscription.checkFailed");
    default:
      return t("app.unexpectedError");
  }
}

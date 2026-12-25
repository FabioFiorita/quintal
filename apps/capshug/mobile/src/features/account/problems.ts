import { refusedWith } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { accountProblem } from "@quintal/auth/client";
import { requiresSubscription } from "@quintal/subscriptions/client";

export function problemMessage(t: Translate, error: unknown): string {
  if (requiresSubscription(error)) return t("paywall.required");
  if (refusedWith(error, "subscription_check_failed")) return t("subscription.checkFailed");
  return t(accountProblem(error));
}

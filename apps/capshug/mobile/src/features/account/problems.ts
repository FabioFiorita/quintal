import type { Translate } from "@capshug/i18n";
import { requiresSubscription, subscriptionProblem } from "@quintal/subscriptions/client";

export function problemMessage(t: Translate, error: unknown): string {
  if (requiresSubscription(error)) return t("paywall.required");
  return t(subscriptionProblem(error));
}

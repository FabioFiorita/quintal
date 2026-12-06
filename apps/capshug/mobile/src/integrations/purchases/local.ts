import type { LocalPaywallLabels } from "@quintal/subscriptions/mobile/purchases/local";
import { pricing, translator, type Locale } from "@capshug/i18n";

export function localPaywallLabels(locale: Locale): LocalPaywallLabels {
  const t = translator(locale);
  const { yearly, monthly } = pricing(locale);
  return {
    yearly: t("paywall.yearlyTrial", { price: yearly }),
    monthly: t("paywall.monthly", { price: monthly }),
    restore: t("paywall.restore"),
  };
}

import {
  plansCopy,
  yearlyPerMonth,
  type LandingAction,
  type Question,
} from "@quintal/landing/contracts";
import { prices, pricing, translator, type Locale } from "@tastik/i18n";
import { appPath, appStoreUrl, sitePath } from "@tastik/i18n/site";
import type { CallToAction } from "../../integrations/analytics/events.ts";

export function landing(locale: Locale) {
  const t = translator(locale);
  const price = pricing(locale);
  const start: LandingAction<CallToAction> = {
    label: t("landing.start"),
    href: appPath,
    action: "start",
  };
  const elsewhere: LandingAction<CallToAction>[] = [
    { label: t("landing.appStore"), href: appStoreUrl, action: "app_store" },
  ];
  const plans = plansCopy({
    translate: t,
    price: { ...price, yearlyPerMonth: yearlyPerMonth(locale, prices[locale]) },
    features: [
      t("price.feature.kinds"),
      t("price.feature.devices"),
      t("price.feature.share"),
      t("price.feature.assistant"),
    ],
  });
  const questions: Question[] = [
    { question: t("faq.afterTrial"), answer: t("faq.afterTrial.answer", { price: price.yearly }) },
    { question: t("faq.devices"), answer: t("faq.devices.answer") },
    { question: t("faq.offline"), answer: t("faq.offline.answer") },
    { question: t("faq.shared"), answer: t("faq.shared.answer") },
    {
      question: t("faq.data"),
      answer: t("faq.data.answer"),
      link: { text: t("faq.data.link"), href: sitePath(locale, "privacy") },
    },
    { question: t("faq.cancel"), answer: t("faq.cancel.answer") },
  ];
  return { start, elsewhere, note: t("landing.trialNote"), plans, questions };
}

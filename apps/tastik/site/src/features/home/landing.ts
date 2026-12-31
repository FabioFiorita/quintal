import {
  plansCopy,
  type LandingAction,
  type LandingOffer,
  type Question,
} from "@quintal/landing/contracts";
import { pricing, translator, type Locale } from "@tastik/i18n";
import { appPath, appStoreUrl, sitePath } from "@tastik/i18n/site";
import type { CallToAction } from "../../integrations/analytics/events.ts";
import { onAppStore } from "../../site.ts";

export function landing(locale: Locale) {
  const t = translator(locale);
  const price = pricing(locale);
  const start: LandingAction<CallToAction> = {
    label: t("landing.start"),
    href: appPath,
    action: "start",
  };
  const elsewhere: LandingOffer<CallToAction>[] = [
    onAppStore
      ? { label: t("landing.appStore"), href: appStoreUrl, action: "app_store" }
      : { label: t("soon.app") },
    { label: t("landing.androidSoon") },
  ];
  const plans = plansCopy({
    translate: t,
    price,
    features: [
      t("price.feature.kinds"),
      t("price.feature.devices"),
      t("price.feature.share"),
      t("price.feature.assistant"),
      t("price.feature.chat"),
      t("price.feature.files"),
    ],
  });
  const questions: Question[] = [
    { question: t("faq.afterTrial"), answer: t("faq.afterTrial.answer", { price: price.yearly }) },
    {
      question: t("faq.devices"),
      answer: onAppStore ? t("faq.devices.answer") : t("soon.devices"),
    },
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

import { pricing, translator, type Locale } from "@capshug/i18n";
import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { plansCopy, type LandingOffer, type Question } from "@quintal/landing/contracts";
import type { CallToAction } from "../../integrations/analytics/events.ts";
import { onAppStore } from "../../site.ts";

export function landing(locale: Locale, released = onAppStore) {
  const t = translator(locale);
  const price = pricing(locale);
  const download: LandingOffer<CallToAction> = released
    ? { label: t("landing.appStore"), href: appStoreUrl, action: "app_store" }
    : { label: t("soon.appStore") };
  const elsewhere: LandingOffer<CallToAction>[] = [{ label: t("landing.androidSoon") }];
  const plans = plansCopy({
    translate: t,
    price,
    features: [
      t("price.feature.reminders"),
      t("price.feature.alarm"),
      t("price.feature.schedules"),
      t("price.feature.packs"),
      t("price.feature.photo"),
      t("price.feature.history"),
      t("price.feature.people"),
      t("price.feature.devices"),
    ],
  });
  const questions: Question[] = [
    { question: t("faq.afterTrial"), answer: t("faq.afterTrial.answer", { price: price.yearly }) },
    { question: t("faq.people"), answer: t("faq.people.answer") },
    { question: t("faq.devices"), answer: t("faq.devices.answer") },
    {
      question: t("faq.pro"),
      answer: t("faq.pro.answer"),
      link: { text: t("faq.pro.link"), href: sitePath(locale, "support") },
    },
    {
      question: t("faq.data"),
      answer: t("faq.data.answer"),
      link: { text: t("faq.data.link"), href: sitePath(locale, "privacy") },
    },
    { question: t("faq.cancel"), answer: t("faq.cancel.answer") },
  ];
  return {
    download,
    elsewhere,
    note: t("landing.trialNote"),
    plans,
    questions,
    finalLead: released ? t("final.lead") : undefined,
  };
}

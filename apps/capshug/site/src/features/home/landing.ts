import { prices, pricing, translator, type Locale } from "@capshug/i18n";
import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { yearlyPerMonth } from "@quintal/landing/contracts";
import type { LandingAction, PlansCopy, Question } from "@quintal/landing/web";
import type { callsToAction } from "../../integrations/analytics/events.ts";

type CallToAction = (typeof callsToAction)[number];

export function landing(locale: Locale) {
  const t = translator(locale);
  const price = pricing(locale);
  const download: LandingAction<CallToAction> = {
    label: t("hero.download"),
    href: appStoreUrl,
    action: "app_store",
  };
  const plans: PlansCopy = {
    title: t("price.title"),
    yearly: {
      name: t("price.yearlyPlan"),
      price: t("price.perYear", { price: price.yearly }),
      perMonth: t("price.worksOut", { price: yearlyPerMonth(locale, prices[locale]) }),
      badge: t("price.freeWeek"),
    },
    monthly: {
      name: t("price.monthlyPlan"),
      price: t("price.perMonth", { price: price.monthly }),
      note: t("price.noFreeWeek"),
    },
    includes: {
      title: t("price.includes"),
      features: [
        t("price.feature.reminders"),
        t("price.feature.schedules"),
        t("price.feature.packs"),
        t("price.feature.photo"),
        t("price.feature.history"),
        t("price.feature.devices"),
      ],
    },
    trial: {
      title: t("price.trial"),
      steps: [
        { when: t("price.today"), what: t("price.today.what") },
        { when: t("price.day5"), what: t("price.day5.what") },
        { when: t("price.day7"), what: t("price.day7.what") },
      ],
    },
    cancel: t("price.cancel"),
    where: t("price.where"),
  };
  const questions: Question[] = [
    { question: t("faq.afterTrial"), answer: t("faq.afterTrial.answer", { price: price.yearly }) },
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
  return { download, note: t("landing.note"), plans, questions };
}

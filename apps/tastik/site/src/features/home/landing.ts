import { yearlyPerMonth } from "@quintal/landing/contracts";
import type { LandingAction, PlansCopy, Question } from "@quintal/landing/web";
import { prices, pricing, translator, type Locale } from "@tastik/i18n";
import { appPath, appStoreUrl, sitePath } from "@tastik/i18n/site";
import type { callsToAction } from "../../integrations/analytics/events.ts";

type CallToAction = (typeof callsToAction)[number];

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
    { label: t("landing.mac"), href: sitePath(locale, "download"), action: "mac" },
  ];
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
        t("price.feature.kinds"),
        t("price.feature.devices"),
        t("price.feature.share"),
        t("price.feature.widgets"),
        t("price.feature.siri"),
        t("price.feature.assistant"),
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

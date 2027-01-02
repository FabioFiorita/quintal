import { translator, type Locale } from "@porcelain/i18n";
import {
  androidReleased,
  appStoreUrl,
  playStoreUrl,
  released,
  sitePath,
} from "@porcelain/i18n/site";
import type { LandingOffer, Question } from "@quintal/landing/contracts";
import type { CallToAction } from "../../integrations/analytics/events.ts";

export function landing(locale: Locale) {
  const t = translator(locale);
  const download: LandingOffer<CallToAction> = released
    ? { label: t("landing.mac"), href: sitePath(locale, "download"), action: "download" }
    : { label: t("soon") };
  const elsewhere: LandingOffer<CallToAction>[] = [];
  if (released)
    elsewhere.push({ label: t("landing.appStore"), href: appStoreUrl, action: "app_store" });
  if (androidReleased)
    elsewhere.push({ label: t("landing.googlePlay"), href: playStoreUrl, action: "google_play" });
  const questions: Question[] = [
    {
      question: t("faq.price"),
      answer: t("faq.price.answer"),
    },
    { question: t("faq.agents"), answer: t("faq.agents.answer") },
    {
      question: t("faq.devices"),
      answer: t(androidReleased ? "faq.devices.answerWithAndroid" : "faq.devices.answer"),
    },
    { question: t("faq.computerOff"), answer: t("faq.computerOff.answer") },
    { question: t("faq.ownAi"), answer: t("faq.ownAi.answer") },
    {
      question: t("faq.data"),
      answer: t("faq.data.answer"),
      link: { text: t("faq.data.link"), href: sitePath(locale, "privacy") },
    },
  ];
  return { download, elsewhere, note: t("landing.note"), questions };
}

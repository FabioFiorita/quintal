import { legalServices, type LegalDocument } from "@quintal/landing/contracts/legal";
import type { LegalPage } from "@quintal/landing/contracts/site";
import type { TranslationKey } from "./index.ts";

export type LegalKey = Extract<TranslationKey, `${LegalPage}.${string}`>;

export const privacyPolicy: LegalDocument<LegalKey> = {
  title: "privacy.title",
  description: "privacy.description",
  updated: { on: "2026-12-24", words: "privacy.updated" },
  sections: [
    {
      title: "privacy.server.title",
      paragraphs: ["privacy.server.1", "privacy.server.2"],
    },
    { title: "privacy.ai.title", paragraphs: ["privacy.ai.1"] },
    {
      title: "privacy.services.title",
      services: legalServices(
        "cloudflare",
        "resend",
        "expo",
        "revenuecat",
        "apple",
        "google",
        "anthropic",
        "posthog",
      ),
      paragraphs: ["privacy.services.1", "privacy.services.2"],
    },
    { title: "privacy.rights.title", paragraphs: ["privacy.rights.1", "privacy.rights.2"] },
  ],
};

export const termsOfUse: LegalDocument<LegalKey> = {
  title: "terms.title",
  description: "terms.description",
  updated: { on: "2026-12-19", words: "terms.updated" },
  intro: "terms.intro",
  sections: [
    { title: "terms.what.title", paragraphs: ["terms.what.1"] },
    { title: "terms.medical.title", paragraphs: ["terms.medical.1", "terms.medical.2"] },
    { title: "terms.account.title", paragraphs: ["terms.account.1"] },
    {
      title: "terms.subscription.title",
      paragraphs: ["terms.subscription.1", "terms.subscription.2", "terms.subscription.3"],
    },
    { title: "terms.fair.title", paragraphs: ["terms.fair.1"] },
    { title: "terms.warranty.title", paragraphs: ["terms.warranty.1"] },
    { title: "terms.law.title", paragraphs: ["terms.law.1"] },
  ],
};

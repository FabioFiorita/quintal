import type { TranslationKey } from "@tastik/i18n";
import { legalServices, type LegalDocument } from "@quintal/landing/contracts/legal";
import type { LegalPage } from "@quintal/landing/contracts/site";

type LegalKey = Extract<TranslationKey, `${LegalPage}.${string}`>;

export const legalDocuments: Record<LegalPage, LegalDocument<LegalKey>> = {
  privacy: {
    title: "privacy.title",
    description: "privacy.description",
    updated: "2026-12-27",
    sections: [
      { title: "privacy.account.title", paragraphs: ["privacy.account.1", "privacy.account.2"] },
      { title: "privacy.ai.title", paragraphs: ["privacy.ai.1", "privacy.ai.2"] },
      {
        title: "privacy.services.title",
        services: legalServices(
          "cloudflare",
          "resend",
          "expo",
          "github",
          "revenuecat",
          "apple",
          "google",
          "stripe",
          "anthropic",
          "posthog",
        ),
        paragraphs: ["privacy.services.1", "privacy.services.2"],
      },
      {
        title: "privacy.rights.title",
        paragraphs: ["privacy.rights.1", "privacy.rights.2"],
      },
    ],
  },
  terms: {
    title: "terms.title",
    description: "terms.description",
    intro: "terms.intro",
    updated: "2026-12-27",
    sections: [
      { title: "terms.site.title", paragraphs: ["terms.site.1"] },
      { title: "terms.account.title", paragraphs: ["terms.account.1"] },
      {
        title: "terms.prices.title",
        paragraphs: ["terms.prices.1", "terms.prices.2", "terms.prices.3"],
      },
      { title: "terms.fair.title", paragraphs: ["terms.fair.1"] },
      { title: "terms.warranty.title", paragraphs: ["terms.warranty.1"] },
      { title: "terms.law.title", paragraphs: ["terms.law.1"] },
    ],
  },
  support: {
    title: "support.title",
    description: "support.description",
    intro: "support.intro",
    sections: [
      { title: "support.pro.title", paragraphs: ["support.pro.1"] },
      { title: "support.cancel.title", paragraphs: ["support.cancel.1"] },
      { title: "support.delete.title", paragraphs: ["support.delete.1"] },
      { title: "support.site.title", paragraphs: ["support.site.1"] },
    ],
  },
};

import type { TranslationKey } from "@porcelain/i18n";
import { legalServices, type LegalDocument } from "@quintal/landing/contracts/legal";
import type { LegalPage } from "@quintal/landing/contracts/site";

type LegalKey = Extract<TranslationKey, `${LegalPage}.${string}`>;

export const legalDocuments: Record<LegalPage, LegalDocument<LegalKey>> = {
  privacy: {
    title: "privacy.title",
    description: "privacy.description",
    updated: "2027-01-02",
    sections: [
      { title: "privacy.account.title", paragraphs: ["privacy.account.1", "privacy.account.2"] },
      {
        title: "privacy.code.title",
        paragraphs: ["privacy.code.1", "privacy.code.copies", "privacy.code.2"],
      },
      {
        title: "privacy.services.title",
        services: legalServices(
          "cloudflare",
          "resend",
          "github",
          "expo",
          "apple",
          "google",
          "posthog",
        ),
        paragraphs: ["privacy.services.1", "privacy.services.2", "privacy.services.3"],
      },
      { title: "privacy.rights.title", paragraphs: ["privacy.rights.1", "privacy.rights.2"] },
    ],
  },
  terms: {
    title: "terms.title",
    description: "terms.description",
    intro: "terms.intro",
    updated: "2026-12-31",
    sections: [
      { title: "terms.site.title", paragraphs: ["terms.site.1"] },
      { title: "terms.account.title", paragraphs: ["terms.account.1"] },
      { title: "terms.computers.title", paragraphs: ["terms.computers.1"] },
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
      { title: "support.computer.title", paragraphs: ["support.computer.1"] },
      { title: "support.delete.title", paragraphs: ["support.delete.1"] },
      { title: "support.site.title", paragraphs: ["support.site.1"] },
    ],
  },
};

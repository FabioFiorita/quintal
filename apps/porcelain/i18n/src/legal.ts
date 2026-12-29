import { legalServices, type LegalDocument } from "@quintal/landing/contracts/legal";
import type { LegalPage } from "@quintal/landing/contracts/site";
import type { TranslationKey } from "./index.ts";

type LegalKey = Extract<TranslationKey, `${LegalPage}.${string}`>;

export const legalDocuments: Record<LegalPage, LegalDocument<LegalKey>> = {
  privacy: {
    title: "privacy.title",
    description: "privacy.description",
    updated: "2026-12-28",
    sections: [
      {
        title: "privacy.machine.title",
        paragraphs: ["privacy.machine.1", "privacy.machine.2"],
      },
      {
        title: "privacy.account.title",
        paragraphs: ["privacy.account.1", "privacy.account.2"],
      },
      { title: "privacy.site.title", paragraphs: ["privacy.site.1"] },
      {
        title: "privacy.services.title",
        services: legalServices("cloudflare"),
        paragraphs: ["privacy.services.1"],
      },
      { title: "privacy.rights.title", paragraphs: ["privacy.rights.1", "privacy.rights.2"] },
    ],
  },
  terms: {
    title: "terms.title",
    description: "terms.description",
    updated: "2026-12-28",
    intro: "terms.intro",
    sections: [
      { title: "terms.what.title", paragraphs: ["terms.what.1"] },
      { title: "terms.checks.title", paragraphs: ["terms.checks.1"] },
      { title: "terms.tools.title", paragraphs: ["terms.tools.1"] },
      { title: "terms.license.title", paragraphs: ["terms.license.1"] },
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
      { title: "support.check.title", paragraphs: ["support.check.1"] },
      { title: "support.connect.title", paragraphs: ["support.connect.1"] },
      { title: "support.remove.title", paragraphs: ["support.remove.1"] },
    ],
  },
};

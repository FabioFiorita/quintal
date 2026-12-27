import { privacyPolicy, termsOfUse, type LegalKey } from "@capshug/i18n/legal";
import type { LegalDocument } from "@quintal/landing/contracts/legal";
import type { LegalPage } from "@quintal/landing/contracts/site";

export const legalDocuments: Record<LegalPage, LegalDocument<LegalKey>> = {
  privacy: privacyPolicy,
  terms: termsOfUse,
  support: {
    title: "support.title",
    description: "support.description",
    intro: "support.intro",
    sections: [
      { title: "support.pro.title", paragraphs: ["support.pro.1"] },
      { title: "support.reminders.title", paragraphs: ["support.reminders.1"] },
      { title: "support.cancel.title", paragraphs: ["support.cancel.1"] },
      { title: "support.report.title", paragraphs: ["support.report.1"] },
      { title: "support.leaflet.title", paragraphs: ["support.leaflet.1"] },
      { title: "support.delete.title", paragraphs: ["support.delete.1"] },
    ],
  },
};

import type { Translate, TranslationKey } from "./index.ts";

export type LegalKey = Extract<TranslationKey, `${"privacy" | "terms" | "support"}.${string}`>;

export interface LegalSection {
  readonly title: LegalKey;
  readonly paragraphs: readonly LegalKey[];
  readonly websiteOnly?: true;
}

export interface LegalDocument {
  readonly title: LegalKey;
  readonly updated: LegalKey;
  readonly intro: LegalKey;
  readonly sections: readonly LegalSection[];
}

export const privacyPolicy: LegalDocument = {
  title: "privacy.title",
  updated: "privacy.updated",
  intro: "privacy.intro",
  sections: [
    { title: "privacy.who.title", paragraphs: ["privacy.who.1"] },
    {
      title: "privacy.server.title",
      paragraphs: ["privacy.server.1", "privacy.server.2", "privacy.server.3"],
    },
    { title: "privacy.ai.title", paragraphs: ["privacy.ai.1", "privacy.ai.2"] },
    { title: "privacy.analytics.title", paragraphs: ["privacy.analytics.1"] },
    { title: "privacy.site.title", paragraphs: ["privacy.site.1"], websiteOnly: true },
    { title: "privacy.services.title", paragraphs: ["privacy.services.1"] },
    { title: "privacy.rights.title", paragraphs: ["privacy.rights.1", "privacy.rights.2"] },
  ],
};

export const termsOfUse: LegalDocument = {
  title: "terms.title",
  updated: "terms.updated",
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

interface LegalValues {
  readonly email: string;
}

export function legalWriter(values: LegalValues) {
  return (t: Translate, key: LegalKey): string => t(key, { email: values.email });
}

export function inTheApp(document: LegalDocument): readonly LegalSection[] {
  return document.sections.filter((section) => section.websiteOnly !== true);
}

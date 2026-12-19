import type { Translate, TranslationKey } from "./index.ts";

export interface LegalSection {
  readonly title: TranslationKey;
  readonly paragraphs: readonly TranslationKey[];
  readonly websiteOnly?: true;
}

export interface LegalDocument {
  readonly title: TranslationKey;
  readonly updated: TranslationKey;
  readonly intro: TranslationKey;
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
      paragraphs: [
        "privacy.server.1",
        "privacy.import",
        "privacy.importPurpose",
        "privacy.server.2",
        "privacy.server.3",
        "privacy.server.4",
        "privacy.server.5",
      ],
    },
    { title: "privacy.reminders.title", paragraphs: ["privacy.reminders.1"] },
    {
      title: "privacy.ai.title",
      paragraphs: [
        "privacy.ai.1",
        "privacy.ai.3",
        "privacy.ai.provider",
        "privacy.choice",
        "privacy.ai.2",
      ],
    },
    {
      title: "privacy.analytics.title",
      paragraphs: ["privacy.analytics.1", "privacy.analytics.2", "privacy.analytics.3"],
    },
    { title: "privacy.site.title", paragraphs: ["privacy.site.1"], websiteOnly: true },
    {
      title: "privacy.services.title",
      paragraphs: ["privacy.services.1", "privacy.services.2", "privacy.services.3"],
    },
    { title: "privacy.rights.title", paragraphs: ["privacy.rights.1", "privacy.rights.2"] },
    { title: "privacy.changes.title", paragraphs: ["privacy.changes.1"] },
  ],
};

export const termsOfUse: LegalDocument = {
  title: "terms.title",
  updated: "terms.updated",
  intro: "terms.intro",
  sections: [
    { title: "terms.what.title", paragraphs: ["terms.what.1"] },
    { title: "terms.medical.title", paragraphs: ["terms.medical.1", "terms.medical.2"] },
    { title: "terms.data.title", paragraphs: ["terms.data.1"] },
    { title: "terms.account.title", paragraphs: ["terms.account.1", "terms.account.2"] },
    {
      title: "terms.subscription.title",
      paragraphs: [
        "terms.pro",
        "terms.basic",
        "terms.limit",
        "terms.paid",
        "terms.subscription.1",
        "terms.subscription.2",
        "terms.reminderWindow",
      ],
    },
    { title: "terms.fair.title", paragraphs: ["terms.fair.1"] },
    { title: "terms.site.title", paragraphs: ["terms.site.1"], websiteOnly: true },
    { title: "terms.warranty.title", paragraphs: ["terms.warranty.1"] },
    { title: "terms.law.title", paragraphs: ["terms.law.1"] },
    { title: "terms.contact.title", paragraphs: ["terms.contact.1"] },
  ],
};

export interface LegalValues {
  readonly email: string;
  readonly server: string;
}

type LegalLookup = (key: TranslationKey, values: LegalValues) => string;

export function legalWriter(values: LegalValues) {
  return (t: Translate, key: TranslationKey): string => (t as unknown as LegalLookup)(key, values);
}

export function inTheApp(document: LegalDocument): readonly LegalSection[] {
  return document.sections.filter((section) => section.websiteOnly !== true);
}

import { limits } from "@tastik/contracts";
import { numbers, type Locale, type Translate, type TranslationKey } from "@tastik/i18n";
import { supportEmail } from "@tastik/i18n/site";

export type LegalPage = "privacy" | "terms" | "support";

export interface LegalSection {
  readonly title: TranslationKey;
  readonly paragraphs: readonly TranslationKey[];
}

export interface LegalContent {
  readonly title: TranslationKey;
  readonly description: TranslationKey;
  readonly intro: TranslationKey;
  readonly updated?: string;
  readonly sections: readonly LegalSection[];
}

export const legalPages: Record<LegalPage, LegalContent> = {
  privacy: {
    title: "privacy.title",
    description: "privacy.description",
    intro: "privacy.intro",
    updated: "2026-12-15",
    sections: [
      { title: "privacy.who.title", paragraphs: ["privacy.who.1"] },
      {
        title: "privacy.account.title",
        paragraphs: [
          "privacy.account.1",
          "privacy.account.2",
          "privacy.account.3",
          "privacy.account.4",
          "privacy.account.5",
        ],
      },
      {
        title: "privacy.assistants.title",
        paragraphs: ["privacy.assistants.1", "privacy.assistants.2", "privacy.assistants.3"],
      },
      {
        title: "privacy.collect.title",
        paragraphs: [
          "privacy.collect.1",
          "privacy.collect.2",
          "privacy.collect.3",
          "privacy.collect.4",
        ],
      },
      { title: "privacy.email.title", paragraphs: ["privacy.email.1", "privacy.email.2"] },
      {
        title: "privacy.services.title",
        paragraphs: [
          "privacy.services.1",
          "privacy.services.2",
          "privacy.services.3",
          "privacy.services.4",
          "privacy.services.5",
        ],
      },
      { title: "privacy.keep.title", paragraphs: ["privacy.keep.1"] },
      {
        title: "privacy.rights.title",
        paragraphs: ["privacy.rights.1", "privacy.rights.2", "privacy.rights.3"],
      },
      { title: "privacy.changes.title", paragraphs: ["privacy.changes.1"] },
    ],
  },
  terms: {
    title: "terms.title",
    description: "terms.description",
    intro: "terms.intro",
    updated: "2026-12-15",
    sections: [
      { title: "terms.site.title", paragraphs: ["terms.site.1", "terms.site.2"] },
      { title: "terms.account.title", paragraphs: ["terms.account.1", "terms.account.2"] },
      {
        title: "terms.prices.title",
        paragraphs: ["terms.prices.1", "terms.prices.2", "terms.prices.3"],
      },
      { title: "terms.pro.title", paragraphs: ["terms.pro.1"] },
      { title: "terms.fair.title", paragraphs: ["terms.fair.1"] },
      { title: "terms.use.title", paragraphs: ["terms.use.1"] },
      { title: "terms.warranty.title", paragraphs: ["terms.warranty.1"] },
      { title: "terms.law.title", paragraphs: ["terms.law.1"] },
      { title: "terms.contact.title", paragraphs: ["terms.contact.1"] },
    ],
  },
  support: {
    title: "support.title",
    description: "support.description",
    intro: "support.intro",
    sections: [
      { title: "support.pro.title", paragraphs: ["support.pro.1"] },
      { title: "support.site.title", paragraphs: ["support.site.1"] },
    ],
  },
};

type LegalLookup = (
  key: TranslationKey,
  options: { email: string; lists: string; items: string },
) => string;

export function legalText(t: Translate, locale: Locale, key: TranslationKey): string {
  const number = numbers(locale);
  return (t as unknown as LegalLookup)(key, {
    email: supportEmail,
    lists: number(limits.listsPerAccount),
    items: number(limits.itemsPerList),
  });
}

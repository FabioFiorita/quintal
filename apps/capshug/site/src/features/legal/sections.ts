import type { Translate, TranslationKey } from "@capshug/i18n";
import { privacyPolicy, termsOfUse, type LegalSection } from "@capshug/i18n/legal";
import { serverAddress, supportEmail } from "../../site.ts";

export type LegalPage = "privacy" | "terms" | "support";

export interface LegalContent {
  readonly title: TranslationKey;
  readonly description: TranslationKey;
  readonly intro: TranslationKey;
  readonly updated?: TranslationKey;
  readonly sections: readonly LegalSection[];
}

export const legalPages: Record<LegalPage, LegalContent> = {
  privacy: { ...privacyPolicy, description: "privacy.description" },
  terms: { ...termsOfUse, description: "terms.description" },
  support: {
    title: "support.title",
    description: "support.description",
    intro: "support.intro",
    sections: [
      { title: "support.reminders.title", paragraphs: ["support.reminders.1"] },
      { title: "support.cancel.title", paragraphs: ["support.cancel.1"] },
      { title: "support.report.title", paragraphs: ["support.report.1"] },
      { title: "support.leaflet.title", paragraphs: ["support.leaflet.1"] },
      { title: "support.delete.title", paragraphs: ["support.delete.1"] },
    ],
  },
};

type LegalLookup = (key: TranslationKey, options: { email: string; server: string }) => string;

export function legalText(t: Translate, key: TranslationKey): string {
  return (t as unknown as LegalLookup)(key, { email: supportEmail, server: serverAddress });
}

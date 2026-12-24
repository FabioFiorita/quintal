import type { Translate, TranslationKey } from "@tastik/i18n";
import { supportEmail } from "@tastik/i18n/site";

export type LegalPage = "privacy" | "terms" | "support";
export type LegalKey = Extract<TranslationKey, `${LegalPage}.${string}`>;

export interface LegalService {
  readonly name: string;
  readonly url: string;
  readonly role: LegalKey;
}

export interface LegalSection {
  readonly title: LegalKey;
  readonly services?: readonly LegalService[];
  readonly paragraphs: readonly LegalKey[];
}

export interface LegalContent {
  readonly title: LegalKey;
  readonly description: LegalKey;
  readonly intro?: LegalKey;
  readonly updated?: string;
  readonly sections: readonly LegalSection[];
}

export const legalPages: Record<LegalPage, LegalContent> = {
  privacy: {
    title: "privacy.title",
    description: "privacy.description",
    updated: "2026-12-24",
    sections: [
      { title: "privacy.account.title", paragraphs: ["privacy.account.1", "privacy.account.2"] },
      { title: "privacy.ai.title", paragraphs: ["privacy.ai.1", "privacy.ai.2"] },
      {
        title: "privacy.services.title",
        services: [
          {
            name: "Cloudflare",
            url: "https://www.cloudflare.com/privacypolicy/",
            role: "privacy.services.cloudflare",
          },
          {
            name: "Resend",
            url: "https://resend.com/legal/privacy-policy",
            role: "privacy.services.resend",
          },
          { name: "Expo", url: "https://expo.dev/privacy", role: "privacy.services.expo" },
          {
            name: "GitHub",
            url: "https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement",
            role: "privacy.services.github",
          },
          {
            name: "RevenueCat",
            url: "https://www.revenuecat.com/privacy",
            role: "privacy.services.revenuecat",
          },
          {
            name: "Apple",
            url: "https://www.apple.com/legal/privacy/",
            role: "privacy.services.apple",
          },
          {
            name: "Google",
            url: "https://policies.google.com/privacy",
            role: "privacy.services.google",
          },
          { name: "Stripe", url: "https://stripe.com/privacy", role: "privacy.services.stripe" },
          {
            name: "Anthropic",
            url: "https://www.anthropic.com/legal/privacy",
            role: "privacy.services.anthropic",
          },
          { name: "PostHog", url: "https://posthog.com/privacy", role: "privacy.services.posthog" },
        ],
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
    updated: "2026-12-19",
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
      { title: "support.site.title", paragraphs: ["support.site.1"] },
    ],
  },
};

export function legalText(t: Translate, key: LegalKey): string {
  return t(key, { email: supportEmail });
}

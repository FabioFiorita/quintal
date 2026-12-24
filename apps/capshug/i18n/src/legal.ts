import type { Translate, TranslationKey } from "./index.ts";

export type LegalKey = Extract<TranslationKey, `${"privacy" | "terms" | "support"}.${string}`>;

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

export interface LegalDocument {
  readonly title: LegalKey;
  readonly updated: LegalKey;
  readonly intro?: LegalKey;
  readonly sections: readonly LegalSection[];
}

export const privacyPolicy: LegalDocument = {
  title: "privacy.title",
  updated: "privacy.updated",
  sections: [
    {
      title: "privacy.server.title",
      paragraphs: ["privacy.server.1", "privacy.server.2"],
    },
    { title: "privacy.ai.title", paragraphs: ["privacy.ai.1"] },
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
        {
          name: "Anthropic",
          url: "https://www.anthropic.com/legal/privacy",
          role: "privacy.services.anthropic",
        },
        { name: "PostHog", url: "https://posthog.com/privacy", role: "privacy.services.posthog" },
      ],
      paragraphs: ["privacy.services.1", "privacy.services.2"],
    },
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

import type { Locale } from "@quintal/i18n/locales";

const services = {
  anthropic: { name: "Anthropic", url: "https://www.anthropic.com/legal/privacy" },
  apple: { name: "Apple", url: "https://www.apple.com/legal/privacy/" },
  cloudflare: { name: "Cloudflare", url: "https://www.cloudflare.com/privacypolicy/" },
  expo: { name: "Expo", url: "https://expo.dev/privacy" },
  github: {
    name: "GitHub",
    url: "https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement",
  },
  google: { name: "Google", url: "https://policies.google.com/privacy" },
  posthog: { name: "PostHog", url: "https://posthog.com/privacy" },
  resend: { name: "Resend", url: "https://resend.com/legal/privacy-policy" },
  revenuecat: { name: "RevenueCat", url: "https://www.revenuecat.com/privacy" },
  stripe: { name: "Stripe", url: "https://stripe.com/privacy" },
} as const;

interface LegalService<Key extends string> {
  readonly name: string;
  readonly url: string;
  readonly role: Key;
}

export function legalServices<Id extends keyof typeof services>(...ids: readonly Id[]) {
  return ids.map((id): LegalService<`privacy.services.${Id}`> => {
    return { ...services[id], role: `privacy.services.${id}` };
  });
}

export interface LegalDocument<Key extends string> {
  readonly title: Key;
  readonly description: Key;
  readonly updated?: { readonly on: string; readonly words: Key };
  readonly intro?: Key;
  readonly sections: readonly {
    readonly title: Key;
    readonly services?: readonly LegalService<Key>[];
    readonly paragraphs: readonly Key[];
  }[];
}

export type LegalText<Key extends string = string> = ReturnType<typeof legalText<Key>>;

export function legalText<Key extends string>(
  document: LegalDocument<Key>,
  {
    locale,
    email,
    translate,
  }: {
    locale: Locale;
    email: string;
    translate: (key: Key, values: { email: string; date: string }) => string;
  },
) {
  const { updated, intro } = document;
  const longDate = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  const date = updated ? longDate.format(new Date(updated.on)) : "";
  const say = (key: Key) => translate(key, { email, date });
  return {
    title: say(document.title),
    description: say(document.description),
    updated: updated ? say(updated.words) : undefined,
    intro: intro ? say(intro) : undefined,
    sections: document.sections.map(({ title, services: named = [], paragraphs }) => ({
      key: title,
      title: say(title),
      services: named.map(({ name, url, role }) => ({ name, url, role: say(role) })),
      paragraphs: paragraphs.map(say),
    })),
  };
}

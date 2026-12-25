export const locales = ["en", "pt-BR"] as const;
export type Locale = (typeof locales)[number];

export const languageNames = {
  en: "English",
  "pt-BR": "Brazilian Portuguese",
} as const satisfies Record<Locale, string>;

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "pt-BR" : "en";
}

export function pickLocale(languageTags: readonly string[]): Locale {
  for (const tag of languageTags) {
    if (/^\s*pt\b/i.test(tag)) return "pt-BR";
    if (/^\s*en\b/i.test(tag)) return "en";
  }
  return "en";
}

export function localeFrom(acceptLanguage: string | null | undefined): Locale {
  return pickLocale(acceptLanguage?.split(",") ?? []);
}

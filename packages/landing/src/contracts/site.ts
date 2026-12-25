import type { Locale } from "@quintal/i18n/locales";

export const legalPages = ["privacy", "terms", "support"] as const;
export type LegalPage = (typeof legalPages)[number];

export function pagePath(locale: Locale, page: string): string {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page === "home" ? prefix || "/" : `${prefix}/${page}`;
}

export function legalLinks(locale: Locale) {
  return [
    { label: "nav.privacy", path: pagePath(locale, "privacy") },
    { label: "nav.terms", path: pagePath(locale, "terms") },
  ] as const;
}

export function footerLinks(locale: Locale, forAssistants: string) {
  return [
    ...legalLinks(locale),
    { label: "nav.support", path: pagePath(locale, "support") },
    { label: "footer.assistants", path: forAssistants },
  ] as const;
}

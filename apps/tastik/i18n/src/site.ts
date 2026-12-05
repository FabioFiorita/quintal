import type { Locale } from "./locales.ts";

export const siteOrigin = "https://tastik.fabiofiorita.com";
export const appPath = "/app/";

export const sitePages = ["home", "privacy", "terms", "support"] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page === "home" ? prefix || "/" : `${prefix}/${page}`;
}

type LegalLabel = "nav.privacy" | "nav.terms" | "nav.support";

export function siteLegalLinks(locale: Locale): readonly { label: LegalLabel; path: string }[] {
  return [
    { label: "nav.privacy", path: sitePath(locale, "privacy") },
    { label: "nav.terms", path: sitePath(locale, "terms") },
    { label: "nav.support", path: sitePath(locale, "support") },
  ];
}

export const assistantsGuide = { label: "footer.assistants", path: "/llms.txt" } as const;

export function siteFooterLinks(
  locale: Locale,
): readonly { label: LegalLabel | typeof assistantsGuide.label; path: string }[] {
  return [...siteLegalLinks(locale), assistantsGuide];
}

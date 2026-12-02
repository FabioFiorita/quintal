import type { Locale } from "@tastik/i18n";

export const pages = ["home", "privacy", "terms", "support"] as const;
export type Page = (typeof pages)[number];

export const supportEmail = "support@tastik.fabiofiorita.com";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL("https://tastik.fabiofiorita.com");
}

export function pagePath(locale: Locale, page: Page): string {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page === "home" ? prefix || "/" : `${prefix}/${page}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "pt-BR" : "en";
}

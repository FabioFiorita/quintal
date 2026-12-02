import type { Locale } from "@tastik/i18n";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL("https://tastik.fabiofiorita.com");
}

export function homePath(locale: Locale): string {
  return locale === "en" ? "/" : `/${locale}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "pt-BR" : "en";
}

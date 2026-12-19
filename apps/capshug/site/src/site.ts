import type { Locale } from "@capshug/i18n";
import { siteOrigin } from "@capshug/i18n/site";

export const supportEmail = "support@capshug.fabiofiorita.com";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "pt-BR" : "en";
}

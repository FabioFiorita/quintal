import type { Locale } from "@tastik/i18n";
import { siteOrigin } from "@tastik/i18n/site";

export const supportEmail = "support@tastik.fabiofiorita.com";

export function siteUrl(site: URL | undefined): URL {
  return site ?? new URL(siteOrigin);
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "pt-BR" : "en";
}

export const connectorUrl = new URL("/api/mcp", siteOrigin).href;

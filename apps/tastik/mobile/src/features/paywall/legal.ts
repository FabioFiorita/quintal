import type { Locale } from "@tastik/i18n";

const site = "https://tastik.fabiofiorita.com";

export function legalPage(locale: Locale, page: "terms" | "privacy") {
  return locale === "en" ? `${site}/${page}` : `${site}/${locale}/${page}`;
}

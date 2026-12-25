import type { Locale } from "@quintal/i18n/locales";

export const siteOrigin = "https://tastik.fabiofiorita.com";
export const appPath = "/app/";
export const appStoreUrl = "https://apps.apple.com/app/id6459197048";
export const supportEmail = "support@tastik.fabiofiorita.com";
export const supportMail = `mailto:${supportEmail}`;
export const macDownloads: Record<Locale, string> = {
  en: "https://tastik.fabiofiorita.com/download",
  "pt-BR": "https://tastik.fabiofiorita.com/pt-BR/download",
};

export const sitePages = ["home", "privacy", "terms", "support", "assistants", "download"] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page === "home" ? prefix || "/" : `${prefix}/${page}`;
}

export function siteLegalLinks(
  locale: Locale,
): readonly { label: "nav.privacy" | "nav.terms"; path: string }[] {
  return [
    { label: "nav.privacy", path: sitePath(locale, "privacy") },
    { label: "nav.terms", path: sitePath(locale, "terms") },
  ];
}

export function siteFooterLinks(locale: Locale): readonly {
  label: "nav.privacy" | "nav.terms" | "nav.support" | "footer.assistants";
  path: string;
}[] {
  return [
    ...siteLegalLinks(locale),
    { label: "nav.support", path: sitePath(locale, "support") },
    { label: "footer.assistants", path: sitePath(locale, "assistants") },
  ];
}

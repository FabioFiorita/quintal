import { legalPages, pagePath } from "@quintal/landing/contracts/site";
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

export const sitePages = ["home", ...legalPages, "assistants", "download"] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  return pagePath(locale, page);
}

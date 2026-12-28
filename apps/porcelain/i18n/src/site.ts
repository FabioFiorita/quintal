import { legalPages, pagePath } from "@quintal/landing/contracts/site";
import type { Locale } from "@quintal/i18n/locales";

export const siteOrigin = "https://porcelain.fabiofiorita.com";
export const supportEmail = "support@porcelain.fabiofiorita.com";
export const repositoryUrl = "https://github.com/FabioFiorita/quintal";

export const sitePages = ["home", ...legalPages] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  return pagePath(locale, page);
}

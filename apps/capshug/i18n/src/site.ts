import { legalPages, pagePath } from "@quintal/landing/contracts/site";
import type { Locale } from "@quintal/i18n/locales";

export const siteOrigin = "https://capshug.fabiofiorita.com";
export const appStoreUrl = "https://apps.apple.com/app/id1580757092";
export const supportEmail = "support@capshug.fabiofiorita.com";

export const sitePages = ["home", ...legalPages] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  return pagePath(locale, page);
}

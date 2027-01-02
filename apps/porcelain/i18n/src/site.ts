import type { Locale } from "@quintal/i18n/locales";
import { legalPages, pagePath } from "@quintal/landing/contracts/site";

export const released: boolean = false;
export const androidReleased: boolean = false;

export const siteOrigin = "https://porcelain.fabiofiorita.com";
export const signInPath = "/app/sign-in";
export const appStoreUrl = "https://apps.apple.com/app/id6796720233";
export const playStoreUrl =
  "https://play.google.com/store/apps/details?id=com.fabiofiorita.porcelain";
export const supportEmail = "porcelain@fabiofiorita.com";
export const downloadUrl = `${siteOrigin}/download`;

export const sitePages = ["home", ...legalPages, "download"] as const;
export type SitePage = (typeof sitePages)[number];

export function sitePath(locale: Locale, page: SitePage): string {
  return pagePath(locale, page);
}

export const onSite = (locale: Locale, page: SitePage) =>
  new URL(sitePath(locale, page), siteOrigin).href;

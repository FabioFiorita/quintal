import type { Locale } from "@quintal/i18n/locales";

export type SitePath<Page extends string = "home"> = (locale: Locale, page: Page) => string;

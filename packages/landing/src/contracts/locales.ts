export const siteLocales = ["en", "pt-BR"] as const;
export type SiteLocale = (typeof siteLocales)[number];

export type SitePath<Page extends string = "home"> = (locale: SiteLocale, page: Page) => string;

export function otherLocale(locale: SiteLocale): SiteLocale {
  return locale === "en" ? "pt-BR" : "en";
}

import { locales, type Locale } from "@quintal/i18n/locales";
import { legalPages } from "../contracts/site.ts";

export function localePages() {
  return locales.map((locale) => ({
    params: { locale: locale === "en" ? undefined : locale },
    props: { locale },
  }));
}

export function legalRoutes() {
  return localePages().flatMap(({ params, props }) =>
    legalPages.map((page) => ({ params: { ...params, page }, props: { ...props, page } })),
  );
}

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

export function markdownPages() {
  return locales.map((locale) => ({
    params: { page: locale === "en" ? "index" : locale },
    props: { locale },
  }));
}

export function markdownPage(page: (locale: Locale, site: URL | undefined) => string) {
  return ({ props, site }: { props: { locale: Locale }; site: URL | undefined }) =>
    new Response(page(props.locale, site), {
      headers: { "content-type": "text/markdown; charset=utf-8" },
    });
}

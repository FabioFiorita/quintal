import { locales } from "@quintal/i18n/locales";
import { pagePath } from "../contracts/site.ts";

export function robotsText(origin: URL): string {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${new URL("/sitemap.xml", origin).href}`,
    "",
  ].join("\n");
}

export function sitemapXml(origin: URL, pages: readonly string[]): string {
  const urls = pages.flatMap((page) => {
    const alternates = locales.map(
      (locale) =>
        `    <xhtml:link rel="alternate" hreflang="${locale}" href="${new URL(pagePath(locale, page), origin).href}"/>`,
    );
    return locales.map((locale) =>
      [
        "  <url>",
        `    <loc>${new URL(pagePath(locale, page), origin).href}</loc>`,
        ...alternates,
        "  </url>",
      ].join("\n"),
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

import { locales, translator } from "@tastik/i18n";
import { pricing } from "../../prices.ts";
import { pagePath, pages, supportEmail } from "../../site.ts";
import { listTypes } from "../try-a-list/list.ts";
import { markdownPath } from "./pages.ts";

const languageNames = { en: "English", "pt-BR": "Brazilian Portuguese" } as const;

export function llmsText(site: URL): string {
  const t = translator("en");
  const usd = pricing("en");
  const brl = pricing("pt-BR");
  return [
    "# Tastik",
    "",
    `> ${t("meta.description")}`,
    "",
    "The new Tastik isn't available yet. This site describes it before launch.",
    "",
    t("hero.lead"),
    "",
    `Kinds of list: ${listTypes.map((type) => t(`try.kind.${type}`)).join(", ")}. The home page describes each one with an example.`,
    "",
    `Plans: ${usd.yearly} a year (${brl.yearly} in Brazil) or ${usd.weekly} a week (${brl.weekly} in Brazil), both with the first week free. ${t("price.pro")}`,
    "",
    "## Pages",
    "",
    ...locales.map(
      (locale) =>
        `- [${translator(locale)("meta.title")}](${new URL(markdownPath(locale), site).href}): the home page in ${languageNames[locale]}, also at ${new URL(pagePath(locale, "home"), site).href}`,
    ),
    `- [Privacy](${new URL(pagePath("en", "privacy"), site).href}): what the site collects; in Portuguese at ${new URL(pagePath("pt-BR", "privacy"), site).href}`,
    `- [Terms](${new URL(pagePath("en", "terms"), site).href}): the terms for this site; in Portuguese at ${new URL(pagePath("pt-BR", "terms"), site).href}`,
    `- [Support](${new URL(pagePath("en", "support"), site).href}): write to ${supportEmail}; in Portuguese at ${new URL(pagePath("pt-BR", "support"), site).href}`,
    "",
  ].join("\n");
}

export function robotsText(site: URL): string {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${new URL("/sitemap.xml", site).href}`,
    "",
  ].join("\n");
}

export function sitemapXml(site: URL): string {
  const urls = pages.flatMap((page) => {
    const alternates = locales.map(
      (locale) =>
        `    <xhtml:link rel="alternate" hreflang="${locale}" href="${new URL(pagePath(locale, page), site).href}"/>`,
    );
    return locales.map((locale) =>
      [
        "  <url>",
        `    <loc>${new URL(pagePath(locale, page), site).href}</loc>`,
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

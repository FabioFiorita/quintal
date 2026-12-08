import { appStoreUrl, sitePages, sitePath } from "@capshug/i18n/site";
import { locales, translator, pricing } from "@capshug/i18n";
import { supportEmail } from "../../site.ts";
import { landing } from "../home/landing.ts";
import { markdownPath } from "./pages.ts";

const languageNames = { en: "English", "pt-BR": "Brazilian Portuguese" } as const;

export function llmsText(site: URL): string {
  const t = translator("en");
  const usd = pricing("en");
  const brl = pricing("pt-BR");
  return [
    "# Capshug",
    "",
    `> ${t("meta.description")}`,
    "",
    t("hero.lead"),
    "",
    "What it does:",
    "",
    ...landing("en").plans.includes.features.map((feature) => `- ${feature}`),
    "",
    "The home page describes each one.",
    "",
    `Get it on the App Store: ${appStoreUrl}`,
    "",
    `Plans: ${usd.yearly} a year (${brl.yearly} in Brazil), with the first week free, or ${usd.monthly} a month (${brl.monthly} in Brazil).`,
    "",
    "## Pages",
    "",
    ...locales.map(
      (locale) =>
        `- [${translator(locale)("meta.title")}](${new URL(markdownPath(locale), site).href}): the home page in ${languageNames[locale]}, also at ${new URL(sitePath(locale, "home"), site).href}`,
    ),
    `- [Privacy](${new URL(sitePath("en", "privacy"), site).href}): what the app and the site keep; in Portuguese at ${new URL(sitePath("pt-BR", "privacy"), site).href}`,
    `- [Terms](${new URL(sitePath("en", "terms"), site).href}): the terms for the app and this site; in Portuguese at ${new URL(sitePath("pt-BR", "terms"), site).href}`,
    `- [Support](${new URL(sitePath("en", "support"), site).href}): write to ${supportEmail}; in Portuguese at ${new URL(sitePath("pt-BR", "support"), site).href}`,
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
  const urls = sitePages.flatMap((page) => {
    const alternates = locales.map(
      (locale) =>
        `    <xhtml:link rel="alternate" hreflang="${locale}" href="${new URL(sitePath(locale, page), site).href}"/>`,
    );
    return locales.map((locale) =>
      [
        "  <url>",
        `    <loc>${new URL(sitePath(locale, page), site).href}</loc>`,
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

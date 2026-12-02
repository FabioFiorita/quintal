import { appStoreUrl, copy, homePath, locales, signInUrl } from "../../copy.ts";
import { pricing } from "../../prices.ts";
import { listTypes } from "../try-a-list/list.ts";
import { markdownPath } from "./pages.ts";

const languageNames = { en: "English", "pt-BR": "Brazilian Portuguese" } as const;

export function llmsText(site: URL): string {
  const text = copy.en;
  const price = pricing("en");
  return [
    "# Tastik",
    "",
    `> ${text.meta.description}`,
    "",
    text.hero.lead,
    "",
    `Kinds of list: ${listTypes.map((type) => text.tryList.labels[type]).join(", ")}. The home page describes each one with an example.`,
    "",
    `Plans: ${price.yearly} a year or ${price.weekly} a week, both with the first ${price.trialDays} days free. ${text.buy.sample}`,
    "",
    "## Pages",
    "",
    ...locales.map(
      (locale) =>
        `- [${copy[locale].meta.title}](${new URL(markdownPath(locale), site).href}): the home page in ${languageNames[locale]}, also at ${new URL(homePath(locale), site).href}`,
    ),
    "",
    "## Get Tastik",
    "",
    `- [App Store](${appStoreUrl}): iPhone, iPad and Mac`,
    `- [Sign in on the web](${signInUrl})`,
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
  const alternates = locales
    .map(
      (locale) =>
        `    <xhtml:link rel="alternate" hreflang="${locale}" href="${new URL(homePath(locale), site).href}"/>`,
    )
    .join("\n");
  const urls = locales
    .map((locale) =>
      [
        "  <url>",
        `    <loc>${new URL(homePath(locale), site).href}</loc>`,
        alternates,
        "  </url>",
      ].join("\n"),
    )
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    urls,
    "</urlset>",
    "",
  ].join("\n");
}

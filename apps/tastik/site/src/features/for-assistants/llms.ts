import { sitePages, sitePath, supportEmail } from "@tastik/i18n/site";
import { locales, translator, pricing } from "@tastik/i18n";
import { connectorUrl } from "../../site.ts";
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
    t("hero.lead"),
    "",
    `Kinds of list: ${listTypes.map((type) => t(`try.kind.${type}`)).join(", ")}. The home page describes each one with an example.`,
    "",
    `Plans: ${usd.yearly} a year (${brl.yearly} in Brazil), with the first week free if eligible, or ${usd.monthly} a month (${brl.monthly} in Brazil).`,
    "",
    "## Pages",
    "",
    ...locales.map(
      (locale) =>
        `- [${translator(locale)("meta.title")}](${new URL(markdownPath(locale), site).href}): the home page in ${languageNames[locale]}, also at ${new URL(sitePath(locale, "home"), site).href}`,
    ),
    `- [Privacy](${new URL(sitePath("en", "privacy"), site).href}): what the site collects; in Portuguese at ${new URL(sitePath("pt-BR", "privacy"), site).href}`,
    `- [Terms](${new URL(sitePath("en", "terms"), site).href}): the terms for this site; in Portuguese at ${new URL(sitePath("pt-BR", "terms"), site).href}`,
    `- [Support](${new URL(sitePath("en", "support"), site).href}): write to ${supportEmail}; in Portuguese at ${new URL(sitePath("pt-BR", "support"), site).href}`,
    `- [Tastik for Mac](${new URL(sitePath("en", "download"), site).href}): the latest Mac app for Apple silicon, or a note that it isn't out yet; in Portuguese at ${new URL(sitePath("pt-BR", "download"), site).href}`,
    `- [Connect an assistant](${new URL(sitePath("en", "assistants"), site).href}): how a person connects an AI assistant to Tastik's MCP server at ${connectorUrl}, which signs in with OAuth; in Portuguese at ${new URL(sitePath("pt-BR", "assistants"), site).href}`,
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

import { expect, test } from "vitest";
import type { SiteLocale } from "../contracts/index.ts";
import { robotsText, sitemapXml } from "./index.ts";

const origin = new URL("https://example.com");
const pages = ["home", "privacy"] as const;

function path(locale: SiteLocale, page: (typeof pages)[number]) {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page === "home" ? prefix || "/" : `${prefix}/${page}`;
}

test("points crawlers at every page in both languages", () => {
  expect(robotsText(origin)).toContain("Sitemap: https://example.com/sitemap.xml");
  const sitemap = sitemapXml(origin, { pages, path });
  for (const address of ["/", "/pt-BR", "/privacy", "/pt-BR/privacy"]) {
    expect(sitemap).toContain(`<loc>https://example.com${address}</loc>`);
  }
  expect(sitemap).toContain(
    '<xhtml:link rel="alternate" hreflang="pt-BR" href="https://example.com/pt-BR/privacy"/>',
  );
});

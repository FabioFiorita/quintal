import { locales, translator } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
import { highlights } from "../home/highlights.ts";
import { llmsText, robotsText, sitemapXml } from "./llms.ts";
import { homeMarkdown } from "./pages.ts";
import { structuredData } from "./structured-data.ts";

const site = new URL("https://capshug.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("carries the home page in Markdown, in both languages", () => {
    for (const locale of locales) {
      const t = translator(locale);
      const page = homeMarkdown(locale, site);
      expect(page).toContain(`# ${t("meta.title")}`);
      expect(page).toContain(t("meta.description"));
      expect(page).toContain(t("hero.lead"));
      expect(page).toContain("https://apps.apple.com/app/id1580757092");
      for (const highlight of highlights) {
        expect(page).toContain(`### ${t(highlight.title)}`);
        expect(page).toContain(t(highlight.text));
      }
      expect(page).not.toMatch(/\{\{?\w+\}?\}/);
    }
  });

  it("prices each language in its own currency, with the trial on the yearly plan", () => {
    expect(homeMarkdown("en", site)).toContain("- $39.99 a year, first week free");
    expect(homeMarkdown("en", site)).toContain("- $5.99 a month");
    expect(homeMarkdown("pt-BR", site)).toContain("R$ 149,90 por ano");
    expect(homeMarkdown("pt-BR", site)).toContain("R$ 19,90 por mês");
  });

  it("links each language, the App Store, the prices and the privacy page in llms.txt", () => {
    const text = llmsText(site);
    expect(text).toContain("https://capshug.fabiofiorita.com/index.md");
    expect(text).toContain("https://capshug.fabiofiorita.com/pt-BR.md");
    expect(text).toContain("https://apps.apple.com/app/id1580757092");
    expect(text).toContain("$39.99 a year (R$ 149,90 in Brazil)");
    expect(text).toContain("$5.99 a month (R$ 19,90 in Brazil)");
    expect(text).toContain("https://capshug.fabiofiorita.com/privacy");
    expect(text).toContain("support@capshug.fabiofiorita.com");
  });

  it("points crawlers at both languages", () => {
    expect(robotsText(site)).toContain("Sitemap: https://capshug.fabiofiorita.com/sitemap.xml");
    const sitemap = sitemapXml(site);
    expect(sitemap).toContain("<loc>https://capshug.fabiofiorita.com/</loc>");
    expect(sitemap).toContain("<loc>https://capshug.fabiofiorita.com/pt-BR</loc>");
    expect(sitemap).toContain('hreflang="pt-BR"');
    for (const page of ["privacy", "terms", "support"]) {
      expect(sitemap).toContain(`<loc>https://capshug.fabiofiorita.com/${page}</loc>`);
      expect(sitemap).toContain(`<loc>https://capshug.fabiofiorita.com/pt-BR/${page}</loc>`);
    }
  });

  it("describes the app for search engines", () => {
    const data = JSON.parse(structuredData("pt-BR", site)) as Record<string, unknown>;
    expect(data).toMatchObject({
      "@type": "MobileApplication",
      name: "Capshug",
      inLanguage: "pt-BR",
      url: "https://capshug.fabiofiorita.com/pt-BR",
      installUrl: "https://apps.apple.com/app/id1580757092",
    });
  });
});

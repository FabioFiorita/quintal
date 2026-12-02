import { describe, expect, it } from "vitest";
import { copy, locales } from "../../copy.ts";
import { listTypes } from "../try-a-list/list.ts";
import { llmsText, robotsText, sitemapXml } from "./llms.ts";
import { homeMarkdown } from "./pages.ts";
import { structuredData } from "./structured-data.ts";

const site = new URL("https://tastik.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("carries the home page in Markdown, in both languages", () => {
    for (const locale of locales) {
      const text = copy[locale];
      const page = homeMarkdown(locale, site);
      expect(page).toContain(`# ${text.meta.title}`);
      expect(page).toContain(text.hero.lead);
      for (const type of listTypes) {
        expect(page).toContain(`### ${text.tryList.labels[type]}`);
        expect(page).toContain(text.tryList.examples[type].note);
      }
      for (const feature of text.buy.features) expect(page).toContain(feature);
      expect(page).toContain(text.buy.sample);
      expect(page).not.toMatch(/\{\w+\}/);
    }
  });

  it("writes amounts and totals the way each language does", () => {
    expect(homeMarkdown("en", site)).toContain("- [ ] Deposit: 1,500");
    expect(homeMarkdown("pt-BR", site)).toContain("- [ ] Caução: 1.500");
    expect(homeMarkdown("en", site)).toContain("- Total: 520.8");
  });

  it("shows ticks, counts and stages as an assistant would read them", () => {
    const page = homeMarkdown("en", site);
    expect(page).toContain("- [x] Passport");
    expect(page).toContain("- [ ] Eggs: 12");
    expect(page).toContain("- Quote from the plumber (Doing)");
  });

  it("links each language's Markdown page from llms.txt, with prices marked as samples", () => {
    const text = llmsText(site);
    expect(text).toContain("https://tastik.fabiofiorita.com/index.md");
    expect(text).toContain("https://tastik.fabiofiorita.com/pt-BR.md");
    expect(text).toContain("$19 a year or $1 a week");
    expect(text).toContain(copy.en.buy.sample);
  });

  it("points crawlers at both languages", () => {
    expect(robotsText(site)).toContain("Sitemap: https://tastik.fabiofiorita.com/sitemap.xml");
    const sitemap = sitemapXml(site);
    expect(sitemap).toContain("<loc>https://tastik.fabiofiorita.com/</loc>");
    expect(sitemap).toContain("<loc>https://tastik.fabiofiorita.com/pt-BR</loc>");
    expect(sitemap).toContain('hreflang="pt-BR"');
  });

  it("describes the app for search engines without a price", () => {
    const data = JSON.parse(structuredData("pt-BR", site)) as Record<string, unknown>;
    expect(data).toMatchObject({
      "@type": "SoftwareApplication",
      name: "Tastik",
      inLanguage: "pt-BR",
      url: "https://tastik.fabiofiorita.com/pt-BR",
    });
    expect(data).not.toHaveProperty("offers");
  });
});

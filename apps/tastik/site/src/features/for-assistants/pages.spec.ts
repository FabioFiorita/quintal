import { locales, translator } from "@tastik/i18n";
import { describe, expect, it } from "vitest";
import { examples } from "../try-a-list/examples.ts";
import { listTypes } from "../try-a-list/list.ts";
import { llmsText, robotsText, sitemapXml } from "./llms.ts";
import { homeMarkdown } from "./pages.ts";
import { structuredData } from "./structured-data.ts";

const site = new URL("https://tastik.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("carries the home page in Markdown, in both languages", () => {
    for (const locale of locales) {
      const t = translator(locale);
      const page = homeMarkdown(locale, site);
      expect(page).toContain(`# ${t("meta.title")}`);
      expect(page).toContain(t("meta.description"));
      expect(page).toContain(t("hero.lead"));
      for (const type of listTypes) {
        expect(page).toContain(`### ${t(`try.kind.${type}`)}`);
        expect(page).toContain(examples(t)[type].note);
      }
      expect(page).not.toMatch(/\{\{?\w+\}?\}/);
    }
  });

  it("prices each language in its own currency", () => {
    expect(homeMarkdown("en", site)).toContain("$14.99 a year, first week free.");
    expect(homeMarkdown("en", site)).toContain("Or $2.99 a month. Everything is in both.");
    expect(homeMarkdown("pt-BR", site)).toContain("R$\u00a059,90 por ano");
    expect(homeMarkdown("pt-BR", site)).toContain("Ou R$\u00a014,90 por mês");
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

  it("links each language, the prices and the privacy page in llms.txt", () => {
    const text = llmsText(site);
    expect(text).toContain("https://tastik.fabiofiorita.com/index.md");
    expect(text).toContain("https://tastik.fabiofiorita.com/pt-BR.md");
    expect(text).toContain("$14.99 a year (R$\u00a059,90 in Brazil)");
    expect(text).toContain("$2.99 a month (R$\u00a014,90 in Brazil)");
    expect(text).toContain("https://tastik.fabiofiorita.com/privacy");
    expect(text).toContain("support@tastik.fabiofiorita.com");
    expect(text).toContain("https://tastik.fabiofiorita.com/assistants");
    expect(text).toContain("https://tastik.fabiofiorita.com/api/mcp");
  });

  it("points crawlers at both languages", () => {
    expect(robotsText(site)).toContain("Sitemap: https://tastik.fabiofiorita.com/sitemap.xml");
    const sitemap = sitemapXml(site);
    expect(sitemap).toContain("<loc>https://tastik.fabiofiorita.com/</loc>");
    expect(sitemap).toContain("<loc>https://tastik.fabiofiorita.com/pt-BR</loc>");
    expect(sitemap).toContain('hreflang="pt-BR"');
    for (const page of ["privacy", "terms", "support", "assistants"]) {
      expect(sitemap).toContain(`<loc>https://tastik.fabiofiorita.com/${page}</loc>`);
      expect(sitemap).toContain(`<loc>https://tastik.fabiofiorita.com/pt-BR/${page}</loc>`);
    }
  });

  it("describes the app for search engines", () => {
    const data = JSON.parse(structuredData("pt-BR", site)) as Record<string, unknown>;
    expect(data).toMatchObject({
      "@type": "SoftwareApplication",
      name: "Tastik",
      inLanguage: "pt-BR",
      url: "https://tastik.fabiofiorita.com/pt-BR",
    });
  });
});

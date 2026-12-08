import { locales, translator } from "@tastik/i18n";
import { describe, expect, it } from "vitest";
import { choiceKinds, examples, listChoices } from "../try-a-list/examples.ts";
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
      for (const choice of listChoices) {
        expect(page).toContain(
          `### ${t(`try.${choice}`)} (${t(`try.kind.${choiceKinds[choice]}`)})`,
        );
        expect(page).toContain(examples(t)[choice].note);
      }
      for (const heading of ["kinds.title", "share.title", "smart.title", "faq.title"] as const) {
        expect(page).toContain(`## ${t(heading)}`);
      }
      expect(page).not.toMatch(/\{\{?\w+\}?\}/);
    }
  });

  it("prices each language in its own currency, with the free week and how to start", () => {
    const en = homeMarkdown("en", site);
    expect(en).toContain("- Yearly: $14.99 a year. Works out to $1.25 a month. 7 days free.");
    expect(en).toContain("- Monthly: $2.99 a month. No free week.");
    expect(en).toContain("- Day 5: We email you, before any charge.");
    expect(en).toContain("[Start your free week](https://tastik.fabiofiorita.com/app/)");
    expect(en).toContain("[Download on the App Store](https://apps.apple.com/app/id6459197048)");
    const pt = homeMarkdown("pt-BR", site);
    expect(pt).toContain(
      "- Anual: R$\u00a059,90 por ano. Sai a R$\u00a04,99 por mês. 7 dias grátis.",
    );
    expect(pt).toContain("- Mensal: R$\u00a014,90 por mês. Sem semana grátis.");
    expect(pt).toContain("[App para Mac](https://tastik.fabiofiorita.com/pt-BR/download)");
  });

  it("writes amounts and totals the way each language does", () => {
    expect(homeMarkdown("en", site)).toContain("- [ ] Drinks: 118.5");
    expect(homeMarkdown("pt-BR", site)).toContain("- [ ] Bebidas: 118,5");
    expect(homeMarkdown("en", site)).toContain("- Total: 293.5");
  });

  it("shows ticks, counts and stages as an assistant would read them", () => {
    const page = homeMarkdown("en", site);
    expect(page).toContain("- [x] Bread");
    expect(page).toContain("- [ ] Toilet paper: 8");
    expect(page).toContain("- Take the photos (Doing)");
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

import { locales, translator } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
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
      expect(page).toContain(t("landing.note"));
      for (const choice of ["daily", "weekdays", "hours", "as_needed"] as const) {
        expect(page).toContain(`- ${t(`try.${choice}`)}: ${t(`try.${choice}.note`)}`);
      }
      for (const section of ["remind", "catalog", "packs"] as const) {
        expect(page).toContain(`## ${t(`${section}.title`)}`);
        expect(page).toContain(t(`${section}.lead`));
      }
      expect(page).toContain(`### ${t("faq.pro")}`);
      expect(page).not.toMatch(/\{\{?\w+\}?\}/);
    }
  });

  it("prices each language in its own currency, with the free week on the yearly plan", () => {
    expect(homeMarkdown("en", site)).toContain(
      "- Yearly: $19.99 a year. Works out to $1.67 a month. 7 days free.",
    );
    expect(homeMarkdown("en", site)).toContain("- Monthly: $3.99 a month. No free week.");
    expect(homeMarkdown("pt-BR", site)).toContain(
      "- Anual: R$\u00a079,99 por ano. Sai por R$\u00a06,67 por mês. 7 dias grátis.",
    );
    expect(homeMarkdown("pt-BR", site)).toContain(
      "- Mensal: R$\u00a019,90 por mês. Sem semana grátis.",
    );
  });

  it("links each language, the App Store, the prices and the privacy page in llms.txt", () => {
    const text = llmsText(site);
    expect(text).toContain("https://capshug.fabiofiorita.com/index.md");
    expect(text).toContain("https://capshug.fabiofiorita.com/pt-BR.md");
    expect(text).toContain("https://apps.apple.com/app/id1580757092");
    expect(text).toContain("$19.99 a year (R$ 79,99 in Brazil)");
    expect(text).toContain("$3.99 a month (R$ 19,90 in Brazil)");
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

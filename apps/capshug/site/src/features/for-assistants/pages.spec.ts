import { describe, expect, it } from "vitest";
import { assistantSummary } from "./llms.ts";
import { homePage } from "./pages.ts";

const site = new URL("https://capshug.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("prices each language in its own currency, with the free week on the yearly plan", () => {
    expect(homePage("en", site)).toContain(
      "- Yearly: $19.99 a year. Works out to $1.67 a month. 7 days free.",
    );
    expect(homePage("en", site)).toContain("- Monthly: $3.99 a month. No free week.");
    expect(homePage("pt-BR", site)).toContain(
      "- Anual: R$\u00a079,99 por ano. Sai por R$\u00a06,67 por mês. 7 dias grátis.",
    );
    expect(homePage("pt-BR", site)).toContain(
      "- Mensal: R$\u00a019,90 por mês. Sem semana grátis.",
    );
  });

  it("links each language, the prices and the privacy page in llms.txt", () => {
    const text = assistantSummary(site);
    expect(text).toContain("https://capshug.fabiofiorita.com/index.md");
    expect(text).toContain("https://capshug.fabiofiorita.com/pt-BR.md");
    expect(text).toContain("$19.99 a year (R$ 79,99 in Brazil)");
    expect(text).toContain("$3.99 a month (R$ 19,90 in Brazil)");
    expect(text).toContain("https://capshug.fabiofiorita.com/privacy");
    expect(text).toContain("support@capshug.fabiofiorita.com");
  });

  it("links the App Store once the app is out, and says it's coming soon until then", () => {
    const store = "https://apps.apple.com/app/id1580757092";
    expect(assistantSummary(site, true)).toContain(store);
    expect(homePage("en", site, true)).toContain(`[Download on the App Store](${store})`);
    for (const text of [
      assistantSummary(site, false),
      homePage("en", site, false),
      homePage("pt-BR", site, false),
    ])
      expect(text).not.toContain("apps.apple.com");
    expect(assistantSummary(site, false)).toContain("coming soon to the App Store");
    expect(homePage("en", site, false)).toContain("Coming soon to the App Store");
    expect(homePage("pt-BR", site, false)).toContain("Em breve na App Store");
  });
});

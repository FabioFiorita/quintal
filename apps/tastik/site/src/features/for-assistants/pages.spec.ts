import { describe, expect, it } from "vitest";
import { assistantSummary } from "./llms.ts";
import { homePage } from "./pages.ts";

const site = new URL("https://tastik.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("prices each language in its own currency, with the free week and how to start", () => {
    const en = homePage("en", site);
    expect(en).toContain(
      "- Yearly: $14.99 a year. Works out to $1.25 a month. 7 days free for new subscribers.",
    );
    expect(en).toContain("- Monthly: $2.99 a month. No free week.");
    expect(en).toContain("- Day 5: We email you, before any charge.");
    expect(en).toContain("[Get started](https://tastik.fabiofiorita.com/app/)");
    const pt = homePage("pt-BR", site);
    expect(pt).toContain(
      "- Anual: R$\u00a059,90 por ano. Sai a R$\u00a04,99 por mês. 7 dias grátis para novos assinantes.",
    );
    expect(pt).toContain("- Mensal: R$\u00a014,90 por mês. Sem semana grátis.");
  });

  it("links the App Store once the phone app is out, and says it's coming soon until then", () => {
    const link = "[Download on the App Store](https://apps.apple.com/app/id6459197048)";
    expect(homePage("en", site, true)).toContain(link);
    expect(homePage("en", site, true)).toContain("Use the iPhone or iPad app");
    for (const text of [
      assistantSummary(site, false),
      homePage("en", site, false),
      homePage("pt-BR", site, false),
    ])
      expect(text).not.toContain("apps.apple.com");
    expect(assistantSummary(site, false)).toContain("The iPhone and iPad app is coming soon.");
    expect(homePage("en", site, false)).toContain("iPhone and iPad app coming soon");
    expect(homePage("pt-BR", site, false)).toContain("App para iPhone e iPad em breve");
  });

  it("writes amounts and totals the way each language does", () => {
    expect(homePage("en", site)).toContain("- [ ] Drinks: 3 × 39.50");
    expect(homePage("pt-BR", site)).toContain("- [ ] Bebidas: 3 × 39,50");
    expect(homePage("en", site)).toContain("- Total: 53.50");
  });
});

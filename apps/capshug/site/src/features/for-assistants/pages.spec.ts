import { describe, expect, it } from "vitest";
import { assistantSummary } from "./llms.ts";
import { homePage } from "./pages.ts";

const site = new URL("https://capshug.fabiofiorita.com");

describe("the pages for AI assistants", () => {
  it("prices each language in its own currency, with the free week on the yearly plan", () => {
    expect(homePage("en", site)).toContain(
      "- Yearly: $19.99 a year. Works out to $1.67 a month. 7 days free for new subscribers.",
    );
    expect(homePage("en", site)).toContain("- Monthly: $3.99 a month. Pay month by month.");
    expect(homePage("pt-BR", site)).toContain(
      "- Anual: R$\u00a079,99 por ano. Sai por R$\u00a06,67 por mês. 7 dias grátis para novos assinantes.",
    );
    expect(homePage("pt-BR", site)).toContain("- Mensal: R$\u00a019,90 por mês. Pague mês a mês.");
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

  it("says the Android app is coming soon", () => {
    expect(assistantSummary(site)).toContain("The Android app is coming soon.");
    expect(homePage("en", site)).toContain("- Android app coming soon");
    expect(homePage("pt-BR", site)).toContain("- App para Android em breve");
  });
});

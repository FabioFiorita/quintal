import { locales, translator } from "@tastik/i18n";
import { describe, expect, it } from "vitest";
import { pagePath, supportEmail } from "../../site.ts";
import { around } from "../../text.ts";
import { legalPages, legalText } from "./sections.ts";

describe("the privacy, terms and support pages", () => {
  it("live at the same path in each language", () => {
    expect(pagePath("en", "privacy")).toBe("/privacy");
    expect(pagePath("pt-BR", "privacy")).toBe("/pt-BR/privacy");
    expect(pagePath("en", "home")).toBe("/");
    expect(pagePath("pt-BR", "home")).toBe("/pt-BR");
  });

  it("have every line in both languages, with the support address filled in", () => {
    for (const locale of locales) {
      const t = translator(locale);
      for (const content of Object.values(legalPages)) {
        const keys = [
          content.title,
          content.intro,
          ...content.sections.flatMap((section) => [section.title, ...section.paragraphs]),
        ];
        for (const key of keys) {
          const text = legalText(t, locale, key);
          expect(text, key).not.toBe(key);
          expect(text, key).not.toMatch(/\{\{\w+\}\}/);
        }
      }
    }
  });

  it("gives everyone a way to reach the owner from each page", () => {
    const t = translator("pt-BR");
    expect(around(t("support.intro", { email: supportEmail }), supportEmail)).toEqual([
      "Escreva para ",
      ". O Fábio lê todas as mensagens e costuma responder em poucos dias, em português ou inglês.",
    ]);
    expect(around("No address here.", supportEmail)).toBeUndefined();
  });

  it("names every service the privacy page promises to", () => {
    const t = translator("en");
    const text = legalPages.privacy.sections
      .flatMap((section) => section.paragraphs)
      .map((key) => legalText(t, "en", key))
      .join(" ");
    for (const service of ["PostHog", "Resend", "Cloudflare", "RevenueCat", "Stripe"])
      expect(text).toContain(service);
  });

  it("states the fair-use limits the server enforces, written for each language", () => {
    expect(legalText(translator("en"), "en", "terms.fair.1")).toContain(
      "up to 1,000 lists, each with up to 5,000 items",
    );
    expect(legalText(translator("pt-BR"), "pt-BR", "terms.fair.1")).toContain(
      "até 1.000 listas, cada uma com até 5.000 itens",
    );
  });
});

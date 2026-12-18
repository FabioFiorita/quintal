import { locales, translator } from "@tastik/i18n";
import { describe, expect, it } from "vitest";
import { supportEmail } from "@tastik/i18n/site";
import { around } from "../../text.ts";
import { legalPages, legalText } from "./sections.ts";

describe("the privacy, terms and support pages", () => {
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

  it.each(locales)("names the services on the %s privacy page", (locale) => {
    const t = translator(locale);
    const text = legalPages.privacy.sections
      .flatMap((section) => section.paragraphs)
      .map((key) => legalText(t, locale, key))
      .join(" ");
    for (const service of [
      "PostHog",
      "Resend",
      "Cloudflare",
      "RevenueCat",
      "Stripe",
      "Claude",
      "Anthropic",
    ])
      expect(text).toContain(service);
  });

  it.each([
    ["en", "shared lists", "Disconnect"],
    ["pt-BR", "listas compartilhadas", "Desconectar"],
  ] as const)(
    "explains shared list access and how to revoke it in %s",
    (locale, shared, disconnect) => {
      const text = legalPages.privacy.sections
        .flatMap((section) => section.paragraphs)
        .map((key) => legalText(translator(locale), locale, key))
        .join(" ");
      expect(text).toContain(shared);
      expect(text).toContain(disconnect);
    },
  );

  it.each([
    ["en", "all tag names", "web subscription"],
    ["pt-BR", "nomes de todas as etiquetas", "assinatura feita pela web"],
  ] as const)("explains Smart Add data and web billing in %s", (locale, tags, web) => {
    const paragraphs = (page: "privacy" | "terms") =>
      legalPages[page].sections
        .flatMap((section) => section.paragraphs)
        .map((key) => legalText(translator(locale), locale, key))
        .join(" ");
    expect(paragraphs("privacy")).toContain(tags);
    expect(paragraphs("terms")).toContain(web);
    expect(legalText(translator(locale), locale, "terms.prices.1")).toContain("App Store");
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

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
          const text = legalText(t, key);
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

  const pageText = (locale: (typeof locales)[number], page: "privacy" | "terms") =>
    legalPages[page].sections
      .flatMap((section) => section.paragraphs)
      .map((key) => legalText(translator(locale), key))
      .join(" ");

  it.each([
    ["en", "shared lists", "Disconnect"],
    ["pt-BR", "listas compartilhadas", "Desconectar"],
  ] as const)(
    "explains shared list access and how to revoke it in %s",
    (locale, shared, disconnect) => {
      expect(pageText(locale, "privacy")).toContain(shared);
      expect(pageText(locale, "privacy")).toContain(disconnect);
    },
  );

  it.each([
    ["en", "a third-party AI service", "tag names", "Delete account"],
    ["pt-BR", "um serviço de IA de terceiros", "as etiquetas da lista", "Apagar conta"],
  ] as const)(
    "explains AI and account deletion in %s without naming the AI vendor",
    (locale, ai, tags, deletion) => {
      const text = pageText(locale, "privacy");
      for (const words of [ai, tags, deletion, "LGPD", supportEmail]) expect(text).toContain(words);
      expect(text).not.toMatch(/Anthropic|Claude|OpenAI/);
    },
  );

  it.each([
    ["en", "renews automatically until you cancel", "If you subscribed on the web"],
    ["pt-BR", "se renova automaticamente até você cancelar", "Se assinou pela web"],
  ] as const)(
    "says how a subscription renews and where to cancel it in %s",
    (locale, renews, web) => {
      for (const words of [renews, web, "App Store"])
        expect(pageText(locale, "terms")).toContain(words);
    },
  );
});

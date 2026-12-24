import { locales, translator } from "@tastik/i18n";
import { describe, expect, it } from "vitest";
import { supportEmail } from "@tastik/i18n/site";
import { legalPages, legalText } from "./sections.ts";

describe("the privacy, terms and support pages", () => {
  it("have every line in both languages, with the support address filled in", () => {
    for (const locale of locales) {
      const t = translator(locale);
      for (const content of Object.values(legalPages)) {
        const keys = [
          content.title,
          ...(content.intro ? [content.intro] : []),
          ...content.sections.flatMap((section) => [
            section.title,
            ...(section.services ?? []).map(({ role }) => role),
            ...section.paragraphs,
          ]),
        ];
        for (const key of keys) {
          const text = legalText(t, key);
          expect(text, key).not.toBe(key);
          expect(text, key).not.toMatch(/\{\{\w+\}\}/);
        }
      }
    }
  });

  const pageText = (locale: (typeof locales)[number], page: "privacy" | "terms") =>
    legalPages[page].sections
      .flatMap((section) => section.paragraphs)
      .map((key) => legalText(translator(locale), key))
      .join(" ");

  it.each([
    ["en", "Claude, an AI service by Anthropic", "items and tags", "Delete account"],
    ["pt-BR", "o Claude, um serviço de IA da Anthropic", "itens e etiquetas", "Apagar conta"],
  ] as const)(
    "explains AI and account deletion in %s and names the AI service",
    (locale, ai, tags, deletion) => {
      const text = pageText(locale, "privacy");
      for (const words of [ai, tags, deletion, supportEmail]) expect(text).toContain(words);
    },
  );
});

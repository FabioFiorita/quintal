import { locales, translator } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
import { supportEmail } from "../../site.ts";
import { around } from "../../text.ts";
import { legalPages, legalText } from "./sections.ts";

function pageText(locale: (typeof locales)[number], page: keyof typeof legalPages) {
  const t = translator(locale);
  const content = legalPages[page];
  return [content.intro, ...content.sections.flatMap((section) => section.paragraphs)]
    .map((key) => legalText(t, key))
    .join(" ");
}

describe("the privacy, terms and support pages", () => {
  it("have every line in both languages, with the addresses filled in", () => {
    for (const locale of locales) {
      const t = translator(locale);
      for (const content of Object.values(legalPages)) {
        const keys = [
          content.title,
          content.description,
          content.intro,
          ...(content.updated ? [content.updated] : []),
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
    expect(around(legalText(t, "support.intro"), supportEmail)).toEqual([
      "Escreva para ",
      ". O Fábio lê todas as mensagens e costuma responder em poucos dias, em português ou inglês.",
    ]);
    for (const locale of locales)
      for (const page of ["privacy", "terms", "support"] as const)
        expect(pageText(locale, page)).toContain(supportEmail);
  });

  it.each([
    ["en", "a third-party AI service", "sets no cookies", "never include medicine names"],
    [
      "pt-BR",
      "um serviço de IA de terceiros",
      "não usa cookies",
      "nunca incluem nomes de remédios",
    ],
  ] as const)(
    "explains AI, cookies and analytics in %s without naming the AI vendor",
    (locale, ai, cookies, analytics) => {
      const text = pageText(locale, "privacy");
      for (const words of [ai, cookies, analytics, "LGPD", "App Store"])
        expect(text).toContain(words);
      expect(text).not.toMatch(/Anthropic|Claude|OpenAI/);
    },
  );

  it("says Capshug isn't medical advice and how a subscription ends", () => {
    const text = pageText("en", "terms");
    expect(text).toContain("doesn't give medical advice");
    expect(text).toContain("You can cancel at any time in the App Store's subscription settings");
    expect(text).toContain("dose reminders stop 30 days after your subscription ends");
    expect(text).toContain("you can track up to two for free");
    expect(text).toContain("You can delete your account at any time in Settings");
  });
});

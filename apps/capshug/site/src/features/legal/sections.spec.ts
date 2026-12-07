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

  it("names every service that handles data, and the AI provider, in both languages", () => {
    for (const locale of locales) {
      const text = pageText(locale, "privacy");
      for (const service of [
        "Cloudflare",
        "Resend",
        "Expo",
        "PostHog",
        "RevenueCat",
        "App Store",
        "Gemini",
        "Google",
        "LGPD",
      ])
        expect(text).toContain(service);
      expect(text).toContain("capshug.fabiofiorita.com");
    }
  });

  it("says the website sets no cookies and says what the app's analytics never carry", () => {
    const text = pageText("en", "privacy");
    expect(text).toContain("It sets no cookies and stores nothing on your device");
    expect(text).toContain("never carry medicine names, amounts, times");
    expect(text).toContain("only whether it was on time or late");
  });

  it("says what happens to an account without a subscription that nobody opens, in both languages", () => {
    expect(pageText("en", "privacy")).toContain(
      "Without a subscription, if you don't open Capshug for 30 days, it sends one last notification asking whether you still take your medicines, and stops your reminders. Opening Capshug turns them back on.",
    );
    expect(pageText("en", "privacy")).toContain(
      "Without a subscription, if you don't open Capshug for a year, your account and every medicine, dose and refill in it are deleted. Capshug emails you 30 days and 7 days before.",
    );
    expect(pageText("pt-BR", "privacy")).toContain(
      "Sem assinatura, se você ficar um ano sem abrir o Capshug, sua conta e todos os remédios, doses e reposições dela são apagados. O Capshug manda um e-mail 30 dias e 7 dias antes.",
    );
    expect(pageText("pt-BR", "terms")).toContain(
      "Uma conta sem assinatura que fica um ano sem ser aberta é apagada, depois de dois e-mails.",
    );
  });

  it("says Capshug isn't medical advice and how a subscription ends", () => {
    const text = pageText("en", "terms");
    expect(text).toContain("Capshug doesn't give medical advice");
    expect(text).toContain("You can cancel at any time in the App Store's subscription settings");
    expect(text).toContain(
      "reminders for the medicines you saved keep coming while you open Capshug at least once a month",
    );
    expect(text).toContain("You can delete your account at any time in Account");
  });
});

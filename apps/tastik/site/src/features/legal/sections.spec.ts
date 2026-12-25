import { translator } from "@tastik/i18n";
import { supportEmail } from "@tastik/i18n/site";
import { legalText } from "@quintal/landing/contracts/legal";
import { describe, expect, it } from "vitest";
import { legalDocuments } from "./sections.ts";

describe("the privacy page", () => {
  it.each([
    ["en", "Claude, an AI service by Anthropic", "items and tags", "Delete account"],
    ["pt-BR", "o Claude, um serviço de IA da Anthropic", "itens e etiquetas", "Apagar conta"],
  ] as const)(
    "explains AI and account deletion in %s and names the AI service",
    (locale, ai, tags, deletion) => {
      const { sections } = legalText(legalDocuments.privacy, {
        locale,
        email: supportEmail,
        translate: translator(locale),
      });
      const text = sections.flatMap(({ paragraphs }) => paragraphs).join(" ");
      for (const words of [ai, tags, deletion, supportEmail]) expect(text).toContain(words);
    },
  );
});

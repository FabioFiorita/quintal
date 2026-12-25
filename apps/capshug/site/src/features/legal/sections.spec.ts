import { translator } from "@capshug/i18n";
import { locales } from "@quintal/i18n/locales";
import { describe, expect, it } from "vitest";
import { supportEmail } from "../../site.ts";
import { legalPages, legalText } from "./sections.ts";

function pageText(locale: (typeof locales)[number], page: keyof typeof legalPages) {
  const t = translator(locale);
  const content = legalPages[page];
  return [
    ...(content.intro ? [content.intro] : []),
    ...content.sections.flatMap((section) => section.paragraphs),
  ]
    .map((key) => legalText(t, key))
    .join(" ");
}

describe("the privacy, terms and support pages", () => {
  it("gives everyone a way to reach the owner from each page", () => {
    for (const locale of locales)
      for (const page of ["privacy", "terms", "support"] as const)
        expect(pageText(locale, page)).toContain(supportEmail);
  });
});

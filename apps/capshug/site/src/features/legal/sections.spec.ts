import { translator } from "@capshug/i18n";
import { supportEmail } from "@capshug/i18n/site";
import { locales } from "@quintal/i18n/locales";
import { legalText } from "@quintal/landing/contracts/legal";
import { legalPages } from "@quintal/landing/contracts/site";
import { describe, expect, it } from "vitest";
import { legalDocuments } from "./sections.ts";

describe("the privacy, terms and support pages", () => {
  it("gives everyone a way to reach the owner from each page", () => {
    for (const locale of locales)
      for (const page of legalPages) {
        const { intro, sections } = legalText(legalDocuments[page], {
          locale,
          email: supportEmail,
          translate: translator(locale),
        });
        const lines = [intro, ...sections.flatMap(({ paragraphs }) => paragraphs)];
        expect(lines.join(" ")).toContain(supportEmail);
      }
  });
});

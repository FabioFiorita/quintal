import { translator } from "@porcelain/i18n";
import { legalDocuments } from "@porcelain/i18n/legal";
import { supportEmail } from "@porcelain/i18n/site";
import { locales } from "@quintal/i18n/locales";
import { legalText } from "@quintal/landing/contracts/legal";
import { legalPages } from "@quintal/landing/contracts/site";
import { expect, it } from "vitest";

it.each(locales.flatMap((locale) => legalPages.map((page) => [page, locale] as const)))(
  "the %s page in %s says how to reach the owner",
  (page, locale) => {
    const text = legalText(legalDocuments[page], {
      locale,
      email: supportEmail,
      translate: translator(locale),
    });
    expect(JSON.stringify(text)).toContain(supportEmail);
  },
);

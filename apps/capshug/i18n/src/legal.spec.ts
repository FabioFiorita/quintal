import { describe, expect, it } from "vitest";
import en from "./locales/en/translation.ts";
import { inTheApp, privacyPolicy, termsOfUse, type LegalDocument } from "./legal.ts";

function keysOf(document: LegalDocument) {
  return [
    document.title,
    document.updated,
    document.intro,
    ...document.sections.flatMap((section) => [section.title, ...section.paragraphs]),
  ];
}

describe("the privacy policy and the terms", () => {
  it.each([
    ["privacy.", privacyPolicy],
    ["terms.", termsOfUse],
  ] as const)(
    "put every %s line in the one document the app and the website show",
    (prefix, document) => {
      const written = Object.keys(en).filter(
        (key) => key.startsWith(prefix) && key !== `${prefix}description`,
      );
      expect(keysOf(document).toSorted()).toEqual(written.toSorted());
    },
  );
});

describe("the phone app's copy of the documents", () => {
  it("leaves out only the privacy policy's section about the website", () => {
    const shown = new Set(inTheApp(privacyPolicy));
    expect(privacyPolicy.sections.filter((section) => !shown.has(section))).toEqual([
      { title: "privacy.site.title", paragraphs: ["privacy.site.1"], websiteOnly: true },
    ]);
    expect(inTheApp(termsOfUse)).toEqual(termsOfUse.sections);
  });
});

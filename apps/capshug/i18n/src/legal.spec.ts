import { describe, expect, it } from "vitest";
import en from "./locales/en/translation.ts";
import { privacyPolicy, termsOfUse } from "./legal.ts";

describe("the privacy policy and the terms", () => {
  it.each([
    ["privacy.", privacyPolicy],
    ["terms.", termsOfUse],
  ] as const)(
    "put every %s line in the one document the app and the website show",
    (prefix, { title, description, updated, intro, sections }) => {
      const shown = sections.flatMap((section) => [
        section.title,
        ...(section.services ?? []).map(({ role }) => role),
        ...section.paragraphs,
      ]);
      const written = Object.keys(en).filter((key) => key.startsWith(prefix));
      expect(
        new Set([title, description, updated?.words, ...(intro ? [intro] : []), ...shown]),
      ).toEqual(new Set(written));
    },
  );
});

import { expect, test } from "vitest";
import { phraseCatalog, stringCatalog } from "./strings.ts";

test("a string catalog carries each key in every language, with placeholders in the source's order", () => {
  const catalog = stringCatalog(
    {
      en: { "widget.take": "Take", "widget.more": "+{{count}} of {{total}} at 100%" },
      "pt-BR": { "widget.take": "Tomar", "widget.more": "{{total}}: +{{count}} a 100%" },
    },
    ["widget.take", "widget.more"],
  );
  expect(catalog).toEqual({
    sourceLanguage: "en",
    version: "1.0",
    strings: {
      "widget.more": {
        extractionState: "manual",
        localizations: {
          en: { stringUnit: { state: "translated", value: "+%1$@ of %2$@ at 100%%" } },
          "pt-BR": { stringUnit: { state: "translated", value: "%2$@: +%1$@ a 100%%" } },
        },
      },
      "widget.take": {
        extractionState: "manual",
        localizations: {
          en: { stringUnit: { state: "translated", value: "Take" } },
          "pt-BR": { stringUnit: { state: "translated", value: "Tomar" } },
        },
      },
    },
  });
});

test("a key missing in a language, or a placeholder the source lacks, stops the catalog", () => {
  expect(() => stringCatalog({ en: { a: "A" }, "pt-BR": {} }, ["a"])).toThrow("pt-BR has no a.");
  expect(() => stringCatalog({ en: { a: "A" }, "pt-BR": { a: "{{name}}" } }, ["a"])).toThrow(
    "pt-BR a uses {{name}}, which the source text lacks.",
  );
});

test("an App Shortcuts phrase is keyed by its source text, with ${name} placeholders in every language", () => {
  expect(
    phraseCatalog(
      {
        en: { "shortcut.took": "I took my {{medicine}} in {{applicationName}}" },
        "pt-BR": { "shortcut.took": "Tomei {{medicine}} no {{applicationName}}" },
      },
      ["shortcut.took"],
    ),
  ).toEqual({
    sourceLanguage: "en",
    version: "1.0",
    strings: {
      "I took my ${medicine} in ${applicationName}": {
        extractionState: "manual",
        localizations: {
          en: {
            stringUnit: {
              state: "translated",
              value: "I took my ${medicine} in ${applicationName}",
            },
          },
          "pt-BR": {
            stringUnit: { state: "translated", value: "Tomei ${medicine} no ${applicationName}" },
          },
        },
      },
    },
  });
  expect(() =>
    phraseCatalog({ en: { a: "Log in {{applicationName}}" }, "pt-BR": { a: "{{name}}" } }, ["a"]),
  ).toThrow("pt-BR a uses {{name}}, which the source text lacks.");
});

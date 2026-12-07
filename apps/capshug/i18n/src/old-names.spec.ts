import { describe, expect, it } from "vitest";
import en from "./locales/en/translation.ts";
import ptBR from "./locales/pt-BR/translation.ts";
import { oldNamesIn, welcomeBackTitle } from "./old-names.ts";

describe("the old app's names", () => {
  it.each([
    ["en", en],
    ["pt-BR", ptBR],
  ] as const)("appear nowhere in the %s copy", (locale, dictionary) => {
    expect(oldNamesIn(locale, dictionary)).toEqual([]);
  });

  it.each([
    ["en", "ItsMedTime"],
    ["en", "It's Med Time"],
    ["pt-BR", "Meu Medicamento"],
    ["pt-BR", "MeuMedicamento"],
  ] as const)("are found when %s copy says %s", (locale, name) => {
    expect(
      oldNamesIn(locale, { "today.title": "Today", "account.about": `Formerly ${name}.` }),
    ).toEqual(["account.about"]);
  });

  it.each(["en", "pt-BR"] as const)(
    "are allowed only in the %s welcome-back title, word for word",
    (locale) => {
      expect(oldNamesIn(locale, { "welcomeBack.title": welcomeBackTitle[locale] })).toEqual([]);
      expect(oldNamesIn(locale, { "welcomeBack.title": `${welcomeBackTitle[locale]}!` })).toEqual([
        "welcomeBack.title",
      ]);
      expect(oldNamesIn(locale, { "welcomeBack.body": welcomeBackTitle[locale] })).toEqual([
        "welcomeBack.body",
      ]);
    },
  );
});

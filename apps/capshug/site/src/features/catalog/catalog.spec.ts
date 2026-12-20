import { locales } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
import { pickedMedicine, suggestionsFor, typing } from "./catalog.ts";

const names = (locale: (typeof locales)[number], typed: string) =>
  suggestionsFor(locale, typed).map(({ name }) => name);

describe("the medicine name demo", () => {
  it("suggests the names each country's catalog uses", () => {
    expect(names("en", "Lo")).toEqual([
      "Loratadine",
      "Losartan Potassium",
      "Losartan Potassium + Hydrochlorothiazide",
    ]);
    expect(names("pt-BR", "Lo")).toEqual([
      "Loratadina",
      "Losartana Potássica",
      "Losartana Potássica + Hidroclorotiazida",
    ]);
  });

  it.each(locales)("in %s, ends the typing pointing at the medicine it then picks", (locale) => {
    const shown = typing.map((typed) => suggestionsFor(locale, typed).length);
    expect(shown).toEqual([0, 0, 3, 2, 2, 2, 2]);
    expect(suggestionsFor(locale, typing.at(-1) ?? "")[0]).toEqual(pickedMedicine(locale));
  });

  it("suggests nothing for a name the catalog doesn't have", () => {
    expect(names("en", "Losartana")).toEqual([]);
    expect(names("pt-BR", "Xarope")).toEqual([]);
  });
});

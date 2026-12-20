import type { Locale } from "@capshug/i18n";

const catalogs = {
  en: [
    { name: "Loratadine", ingredient: "loratadine" },
    { name: "Losartan Potassium", ingredient: "losartan" },
    {
      name: "Losartan Potassium + Hydrochlorothiazide",
      ingredient: "losartan potassium, hydrochlorothiazide",
    },
  ],
  "pt-BR": [
    { name: "Loratadina", ingredient: "loratadina" },
    { name: "Losartana Potássica", ingredient: "losartana" },
    {
      name: "Losartana Potássica + Hidroclorotiazida",
      ingredient: "losartana potássica, hidroclorotiazida",
    },
  ],
} as const satisfies Record<Locale, readonly { name: string; ingredient: string }[]>;

export const typing = ["", "L", "Lo", "Los", "Losa", "Losar", "Losar"] as const;

export function suggestionsFor(locale: Locale, typed: string) {
  if (typed.length < 2) return [];
  const start = typed.toLocaleLowerCase(locale);
  return catalogs[locale].filter(({ name }) => name.toLocaleLowerCase(locale).startsWith(start));
}

export function pickedMedicine(locale: Locale) {
  return catalogs[locale][1];
}

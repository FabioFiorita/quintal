import type { Locale } from "./locales.ts";

export const welcomeBackTitle = {
  en: "ItsMedTime is now Capshug",
  "pt-BR": "O Meu Medicamento agora é Capshug",
} as const satisfies Record<Locale, string>;

const oldName = /Meu\s*Medicamento|It[’']?s\s*Med\s*Time/;

export function oldNamesIn(locale: Locale, dictionary: Readonly<Record<string, string>>): string[] {
  return Object.entries(dictionary)
    .filter(
      ([key, text]) =>
        oldName.test(text) && !(key === "welcomeBack.title" && text === welcomeBackTitle[locale]),
    )
    .map(([key]) => key);
}

import { expect, test } from "vitest";
import { wordsTypedAgain } from "./shared-wording.ts";

test("refuses words an app types although another app shows them in every language", () => {
  const tastik = {
    product: "tastik",
    typed: ["help.rate", "nav.title", "lists.new"],
    wording: {
      en: { "help.rate": "Rate Tastik", "nav.title": "Lists", "lists.new": "New list" },
      "pt-BR": { "help.rate": "Avaliar o Tastik", "nav.title": "Listas", "lists.new": "Nova" },
    },
  };
  const capshug = {
    product: "capshug",
    typed: ["nav.title"],
    wording: {
      en: { "help.rate": "Rate Capshug", "nav.title": "Lists" },
      "pt-BR": { "help.rate": "Avaliar o Capshug", "nav.title": "Remédios" },
    },
  };
  expect(wordsTypedAgain([tastik, capshug])).toEqual([
    "apps/tastik/i18n: help.rate says the same in capshug.",
  ]);
});

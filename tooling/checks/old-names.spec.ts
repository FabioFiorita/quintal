import { expect, test } from "vitest";
import { oldNamesIn } from "./old-names.ts";

test("refuses the old app's names in copy, however they're written", () => {
  expect(
    oldNamesIn(
      "apps/capshug/i18n/src/locales/pt-BR/translation.ts",
      `export default {
  "welcome": "Bem-vindo ao Meu Medicamento",
  "title": "ItsMedTime",
  "current": "Capshug",
};`,
    ),
  ).toEqual([
    "apps/capshug/i18n/src/locales/pt-BR/translation.ts:2 Meu Medicamento",
    "apps/capshug/i18n/src/locales/pt-BR/translation.ts:3 ItsMedTime",
  ]);
});

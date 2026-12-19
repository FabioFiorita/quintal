import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { capshugCopy, oldNamesIn } from "./old-names.ts";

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

test("reads both languages and the widget's and Siri's strings, not code that keeps old identifiers", () => {
  const copy = capshugCopy(fileURLToPath(new URL("../../", import.meta.url)));
  expect(copy).toEqual(
    expect.arrayContaining([
      "apps/capshug/i18n/src/locales/en/translation.ts",
      "apps/capshug/i18n/src/locales/pt-BR/translation.ts",
      "apps/capshug/mobile/targets/widget/_shared/AppShortcuts.xcstrings",
      "apps/capshug/mobile/targets/widget/_shared/Localizable.xcstrings",
    ]),
  );
  expect(copy).not.toContain("apps/capshug/mobile/identity.json");
});

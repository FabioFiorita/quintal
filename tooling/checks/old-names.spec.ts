import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { oldNameProblems, oldNamesIn } from "./old-names.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("refuses the old app's names in copy, code and docs, however they're written", () => {
  expect(
    oldNamesIn(
      "apps/capshug/i18n/src/locales/pt-BR.json",
      `{
  "welcome": "Bem-vindo ao Meu Medicamento",
  "title": "ItsMedTime",
  "slug": "its-med-time",
  "store": "meumedicamento"
}`,
    ),
  ).toEqual([
    "apps/capshug/i18n/src/locales/pt-BR.json:2 Meu Medicamento",
    "apps/capshug/i18n/src/locales/pt-BR.json:3 ItsMedTime",
    "apps/capshug/i18n/src/locales/pt-BR.json:4 its-med-time",
    "apps/capshug/i18n/src/locales/pt-BR.json:5 meumedicamento",
  ]);
});

test("keeps the old app's identifiers and the Capshug name", () => {
  expect(
    oldNamesIn(
      "apps/capshug/mobile/app.config.ts",
      `const appId = "com.fabiofiorita.meuMedicamento";
const group = "group.com.fabiofiorita.meumedicamento";
const kind = "ItsMedTimeNextMedication";
const left = "itsmedtime.7a2d9b5f";
const welcome = "Welcome to Capshug";`,
    ),
  ).toEqual([]);
});

test("an identifier doesn't excuse the old name written beside it", () => {
  expect(
    oldNamesIn(
      "apps/capshug/AGENTS.md",
      "Meu Medicamento ships as com.fabiofiorita.meuMedicamento",
    ),
  ).toEqual(["apps/capshug/AGENTS.md:1 Meu Medicamento"]);
});

test("Capshug's files carry no old name today", () => {
  expect(oldNameProblems(root)).toEqual([]);
});

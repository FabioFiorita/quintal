import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  callsWithoutVerb,
  doseVerbProblems,
  keysWithVerb,
  missingVerbs,
  productWording,
} from "./dose-verb.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const keys = keysWithVerb({
  "today.take": "Take",
  "today.take_use": "Use",
  "today.skip": "Skip",
  "signIn.error.email_taken": "Taken",
});

test("only a key with a _use variant needs the verb", () => {
  expect([...keys]).toEqual(["today.take"]);
});

test("refuses a sentence with a _use variant called without the verb", () => {
  expect(
    callsWithoutVerb(
      "apps/capshug/mobile/src/features/today/screen.tsx",
      `const label = t("today.take");
const named = t("today.take", { name: medicine.name });
const nested = t("today.take", { name: format(t("today.skip")) });`,
      keys,
    ),
  ).toEqual([
    "apps/capshug/mobile/src/features/today/screen.tsx:1 today.take",
    "apps/capshug/mobile/src/features/today/screen.tsx:2 today.take",
    "apps/capshug/mobile/src/features/today/screen.tsx:3 today.take",
  ]);
});

test("passes the verb from doseVerb, across lines, and keys without a variant", () => {
  expect(
    callsWithoutVerb(
      "apps/capshug/mobile/src/features/today/screen.tsx",
      `const label = t("today.take", { context: doseVerb(medicine.form) });
const named = t("today.take", {
  name: medicine.name,
  context: verb,
});
const skip = t("today.skip");`,
      keys,
    ),
  ).toEqual([]);
});

test("refuses a hard-coded verb, a key chosen by a ternary, and a template of verb keys", () => {
  const all = new Set([
    "today.take",
    "today.skip",
    "status.open",
    "status.done",
    "unit.g",
    "unit.ml",
  ]);
  const verbs = new Set(["today.take", "status.open", "status.done"]);
  expect(
    callsWithoutVerb(
      "apps/capshug/mobile/src/features/today/screen.tsx",
      `const a = t("today.take", { context: "take" });
const b = t(late ? "today.take" : "today.skip", { name });
const c = t(\`status.\${status}\`);
const d = t(\`status.\${status}\`, { context: verb });
const e = t(\`unit.\${unit}\`);`,
      verbs,
      all,
    ),
  ).toEqual([
    "apps/capshug/mobile/src/features/today/screen.tsx:1 today.take",
    "apps/capshug/mobile/src/features/today/screen.tsx:2 today.take",
    "apps/capshug/mobile/src/features/today/screen.tsx:3 status.open, status.done",
  ]);
});

test("a sentence with a _use variant has every other verb too, so no form falls back to take", () => {
  expect(
    missingVerbs({
      "today.take": "Take",
      "today.take_use": "Use",
      "today.take_inject": "Inject",
      "today.takeNow": "Take now",
      "today.takeNow_use": "Use now",
      "signIn.error.email_taken": "Taken",
    }),
  ).toEqual(["today.takeNow_inject"]);
});

test("every product's sentences with a _use variant pass the verb", async () => {
  expect(await doseVerbProblems(root)).toEqual([]);
});

test("wording in a hidden folder under apps, like a lint spec's sample, is not a product", async () => {
  const temporary = mkdtempSync(join(tmpdir(), "dose-verb-"));
  try {
    for (const product of ["demo", ".lint-snippet-a1b2c3"]) {
      const locale = join(temporary, "apps", product, "i18n/src/locales/en");
      mkdirSync(locale, { recursive: true });
      writeFileSync(join(locale, "translation.ts"), 'export default { "form.save": "Save" };\n');
    }
    expect((await productWording(temporary)).map(({ product }) => product)).toEqual(["demo"]);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

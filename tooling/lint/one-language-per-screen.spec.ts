import { expect, test } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const { root } = lintSamples();

const twoLanguages = root(
  `import { describe, test } from "vitest";
test.each([{ locale: "en", save: "Save" }, { locale: "pt-BR", save: "Salvar" }] as const)("saves in $locale", () => {});
describe.each(["en", "pt-BR"] as const)("the paywall in %s", () => {});`,
  "example.spec.tsx",
);
const oneLanguage = root(
  `import { test } from "vitest";
test.each([["pt-BR", "19,99"], ["pt-BR", "1.500"]] as const)("reads %s amounts", () => {});
test.each([["Milk"], ["Eggs"]])("adds %s", () => {});`,
  "one-language.spec.tsx",
);
const server = root(
  `import { test } from "vitest";
test.each(["en", "pt-BR"] as const)("writes the email in %s", () => {});`,
  "email.spec.ts",
);

test("refuses a screen test that runs in both languages", () => {
  expectRuleErrors(twoLanguages(), "one-language-per-screen", [2, 3]);
});

test("accepts a screen test in one language, and a server that picks the language", () => {
  expect(oneLanguage().stdout).toBe("");
  expect(server().stdout).toBe("");
});

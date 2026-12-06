import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  allowedCopies,
  appSources,
  copyMessage,
  crossAppCopyProblems,
  similarity,
} from "./cross-app-copies.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

function adapter(product: string, extra = "") {
  const Product = product[0]!.toUpperCase() + product.slice(1);
  return [
    `import type { ${Product}Client } from "@${product}/client";`,
    `import { translator } from "@${product}/i18n";`,
    "",
    `export function createLocalPaywall(client: ${Product}Client, locale: string) {`,
    "  const t = translator(locale);",
    "  const bought: string[] = [];",
    "  let next: string | undefined;",
    "  function buy(plan: string) {",
    "    const outcome = next ?? 'bought';",
    "    next = undefined;",
    "    if (outcome === 'failed') return false;",
    "    bought.push(plan);",
    "    return true;",
    "  }",
    "  return {",
    "    buy,",
    "    label: t('paywall.restore'),",
    `    read: () => [...bought],${extra}`,
    "  };",
    "}",
  ].join("\n");
}

const planted = new Map([
  ["apps/tastik/mobile/src/integrations/purchases/local.ts", adapter("tastik")],
  ["apps/capshug/mobile/src/integrations/purchases/local.ts", adapter("capshug")],
]);

test("refuses a same-path file copied into a second product, even with the product renamed", () => {
  expect(crossAppCopyProblems(planted, [])).toEqual([
    `apps/capshug/mobile/src/integrations/purchases/local.ts and apps/tastik/mobile/src/integrations/purchases/local.ts are 100% the same. ${copyMessage}`,
  ]);
  expect(copyMessage).toContain("packages/<name>");
  expect(copyMessage).toContain("as options");
});

test("passes once the shared code lives in a package and each product only binds it", () => {
  const deduplicated = new Map([
    [
      "apps/tastik/mobile/src/integrations/purchases/local.ts",
      'export { createLocalPaywall } from "@quintal/subscriptions/mobile/purchases/local";',
    ],
    [
      "apps/capshug/mobile/src/integrations/purchases/local.ts",
      'export { createLocalPaywall } from "@quintal/subscriptions/mobile/purchases/local";',
    ],
  ]);
  expect(crossAppCopyProblems(deduplicated, [])).toEqual([]);
});

test("leaves short files, different paths and files that grew apart alone", () => {
  const short = 'export { pricing } from "./prices.ts";\n'.repeat(14);
  const grewApart = [...Array(20).keys()].map((line) => `export const step${line} = ${line};`);
  expect(
    crossAppCopyProblems(
      new Map([
        ["apps/tastik/client/src/index.ts", short],
        ["apps/capshug/client/src/index.ts", short],
        ["apps/tastik/mobile/src/a.ts", adapter("tastik")],
        ["apps/capshug/mobile/src/b.ts", adapter("capshug")],
        ["apps/tastik/mobile/src/c.ts", grewApart.join("\n")],
        ["apps/capshug/mobile/src/c.ts", grewApart.slice(0, 15).join("\n")],
      ]),
      [],
    ),
  ).toEqual([]);
  expect(similarity(grewApart, grewApart.slice(0, 15))).toBeCloseTo(30 / 35);
});

test("allows a listed binding, and refuses a listed path that is no longer a copy", () => {
  const path = "mobile/src/integrations/purchases/local.ts";
  expect(crossAppCopyProblems(planted, [{ path }])).toEqual([]);
  expect(crossAppCopyProblems(new Map(), [{ path }])).toEqual([
    `${path} is on the allowlist in tooling/checks/cross-app-copies.ts, but no two products have it as a copy anymore. Remove it from allowedCopies so the list stays the exceptions that exist.`,
  ]);
});

test("every allowed copy says why", () => {
  for (const { reason } of allowedCopies) expect(reason.length).toBeGreaterThan(20);
});

test("the repository has no copied files between products", () => {
  expect(crossAppCopyProblems(appSources(root))).toEqual([]);
});

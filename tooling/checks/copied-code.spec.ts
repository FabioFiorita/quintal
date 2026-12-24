import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  copiedCodeMessage,
  copiedCodeProblems,
  minimumRun,
  productSources,
} from "./copied-code.ts";

const rule = (name: string) =>
  `export function ${name}(date: string) {\n  const day = new Date(date).getUTCDay();\n  return day === 0 ? 7 : day;\n}\n`;
const steps = (count: number) =>
  Array.from({ length: count }, (_, index) => `  runStep("number ${index}");`).join("\n");

const server = "apps/tastik/server/src/features/lists/domain.ts";
const client = "apps/tastik/client/src/features/lists/items.ts";

test("refuses a function written twice, even under another name and in another part", () => {
  const files = new Map([
    [server, rule("isoWeekday")],
    [client, `const gap = 1;\n\n${rule("weekdayOf")}`],
  ]);
  expect(copiedCodeProblems(files, [])).toEqual([
    `${server}:1 and ${client}:3 have the same 4 lines. ${copiedCodeMessage}`,
  ]);
});

test("refuses a long run of the same lines inside two different functions", () => {
  const files = new Map([
    [server, `function a() {\n  first();\n${steps(minimumRun)}\n}\n`],
    [client, `function b() {\n${steps(minimumRun)}\n  last();\n}\n`],
  ]);
  expect(copiedCodeProblems(files, [])).toEqual([
    `${server}:3 and ${client}:2 have the same ${minimumRun} lines. ${copiedCodeMessage}`,
  ]);
});

test("accepts short runs and the same imports", () => {
  const imports = `import {\n${steps(minimumRun).replaceAll(/runStep\("number (\d+)"\);/g, "part$1,")}\n} from "./parts.ts";\n`;
  const files = new Map([
    [server, `${imports}function a() {\n  first();\n${steps(minimumRun - 1)}\n}\n`],
    [client, `${imports}function b() {\n${steps(minimumRun - 1)}\n  last();\n}\n`],
  ]);
  expect(copiedCodeProblems(files, [])).toEqual([]);
});

test("asks for a listed pair's removal once its code has one home", () => {
  const listed = [{ files: [server, client] as const }];
  const copied = new Map([
    [server, rule("isoWeekday")],
    [client, rule("isoWeekday")],
  ]);
  expect(copiedCodeProblems(copied, listed)).toEqual([]);
  expect(copiedCodeProblems(new Map([[server, rule("isoWeekday")]]), listed)).toEqual([
    expect.stringContaining("no longer share code"),
  ]);
});

test("the repository has no copies beyond the listed ones", () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  expect(copiedCodeProblems(productSources(root))).toEqual([]);
});

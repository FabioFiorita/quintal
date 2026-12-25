import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";
import { maximumHooks } from "./structure-rules.ts";

const lint = lintSamples();

const component = (name: string, hooks: number) =>
  `export function ${name}() {\n${"  useThing();\n".repeat(hooks)}  return null;\n}\n`;
const thing = 'import { useThing } from "./thing.ts";\n';

const table = 'const table = { 404: { description: "Not found" } };\n';

const result = lint.apps({
  "web/src/helper-first.tsx":
    "function Row() {\n  return null;\n}\nexport function Table() {\n  return <Row />;\n}\n",
  "mobile/src/hook-first.tsx":
    "function useRows() {\n  return [];\n}\nexport function Rows() {\n  return useRows().length;\n}\n",
  "web/src/main-first.tsx":
    "const gap = 4;\nexport function Table() {\n  return <Row gap={gap} />;\n}\nfunction Row({ gap }: { gap: number }) {\n  return gap;\n}\n",
  "web/src/several-parts.tsx":
    "function Row() {\n  return null;\n}\nexport function Table() {\n  return <Row />;\n}\nexport function Board() {\n  return <Row />;\n}\n",
  "mobile/src/crowded.tsx": thing + component("Crowded", maximumHooks + 1),
  "mobile/src/full.tsx": thing + component("Full", maximumHooks),
  "mobile/src/wiring.tsx": thing + component("useWiring", maximumHooks + 1),
  "web/src/bumped.ts":
    "export const bumped = (item: { version: number }) => ({ ...item, version: item.version + 1 });\n",
  "client/src/bumped.ts":
    "export const bumped = (item: { version: number }) => ({ ...item, version: item.version + 1 });\n",
  "web/src/read.ts":
    "export const same = (item: { version: number }, other: { version: number }) => item.version === other.version;\n",
  "server/src/one-line-each.ts": `${table}export const responses = { 404: table[404] };\n`,
  "server/src/one-call.ts": `${table}const errors = (status: 404) => ({ [status]: table[status] });\nexport const responses = { ...errors(404) };\n`,
  "mobile/src/by-hand.ts":
    'export const gone = (refused: { body?: { error: string } }) => refused.body?.error === "list_not_found";\n',
  "web/src/plan-by-hand.ts":
    'export const ended = (code: string) => code === "subscription_required";\n',
  "client/src/plan-by-code.ts":
    'import { refusedWith } from "./product.ts";\nexport const ended = (error: unknown) => refusedWith(error, "subscription_required");\n',
  "client/src/asked.ts":
    'import { requiresSubscription } from "@quintal/subscriptions/client";\nimport { refusal, refusedWith } from "./product.ts";\nexport const gone = (error: unknown) => refusedWith(error, "list_not_found") || requiresSubscription(error);\nexport const code = (error: unknown) => refusal(error)?.error;\n',
  "server/src/ticket.ts":
    'export const text = (binary: string) => btoa(binary).replaceAll("+", "-");\n',
  "client/src/token.ts": 'export const bytes = (text: string) => atob(text.replace(/_/g, "/"));\n',
  "client/src/amount.ts": "export const kept = (x: number) => Math.round(x * 1e3) / 1_000;\n",
  "web/src/amount-text.ts": "export const kept = (x: number) => Number(x.toFixed(3));\n",
  "contracts/src/long-name.ts":
    'import { limits } from "./values.pure.ts";\nexport const kept = (name: string) => `${name.slice(0, limits.nameLength - 1)}…`;\n',
  "contracts/src/percent.ts":
    'import { limits } from "./values.pure.ts";\nexport const percent = (part: number) => Math.round(part * 100) / 100;\nexport const first = (names: string[]) => names.slice(0, limits.names);\n',
  "mobile/src/file-name.ts":
    'export const kept = (name: string) => name.replace(/[/\\\\]/g, "_").replaceAll("-", " ");\n',
});

const reported = (file: string) =>
  result()
    .stdout.split("\n")
    .filter((line) => line.includes(`/${file}:`) && line.includes("structure-rules("));

test.each([
  ["helper-first.tsx", "Put Table"],
  ["hook-first.tsx", "Put Rows"],
  ["crowded.tsx", `Crowded calls ${maximumHooks + 1} hooks`],
  ["web/src/bumped.ts", "server's rule"],
  ["one-line-each.ts", "...errors(400, 401)"],
  ["by-hand.ts", "refusedWith(error"],
  ["plan-by-hand.ts", "requiresSubscription(error)"],
  ["plan-by-code.ts", "requiresSubscription(error)"],
  ["ticket.ts", "toBase64Url"],
  ["token.ts", "fromBase64Url"],
  ["amount.ts", "toThousandths"],
  ["amount-text.ts", "toThousandths"],
  ["long-name.ts", "cutBetweenCharacters"],
])("refuses %s", (file, message) => {
  expect(reported(file)).toEqual([expect.stringContaining(message)]);
});

test.each([
  "main-first.tsx",
  "several-parts.tsx",
  "full.tsx",
  "wiring.tsx",
  "client/src/bumped.ts",
  "read.ts",
  "one-call.ts",
  "asked.ts",
  "file-name.ts",
  "percent.ts",
])("accepts %s", (file) => {
  expect(reported(file)).toEqual([]);
});

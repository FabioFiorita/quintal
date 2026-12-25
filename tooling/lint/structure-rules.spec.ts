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
])("accepts %s", (file) => {
  expect(reported(file)).toEqual([]);
});

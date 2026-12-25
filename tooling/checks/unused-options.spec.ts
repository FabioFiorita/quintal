import { expect, test } from "vitest";
import { messages, unusedOptionProblems } from "./unused-options.ts";

const row = "packages/ui/src/mobile/rows.tsx";
const screen = "apps/capshug/mobile/src/features/today/screen.tsx";

const problems = (files: Record<string, string>) =>
  unusedOptionProblems(new Map(Object.entries(files)));

test("refuses a prop, an option and a parameter that no call fills", () => {
  expect(
    problems({
      [row]: `interface RowProps { title: string; tone?: "danger"; icon?: string }
export function Row({ title, tone, icon }: RowProps) { return <Text tone={tone}>{icon}{title}</Text>; }
export const read = (path: string, options: { retries?: number; quiet?: boolean } = {}) => fetch(path);
export function wait(ms = 100) { return ms; }
`,
      [screen]: `import { Row, read, wait } from "@quintal/ui/mobile";
const shown = <Row title="Milk" icon="cart" />;
const file = read("/file", { quiet: true });
const paused = wait();
`,
    }),
  ).toEqual([
    `${row}:2: ${messages.unused("Row", "tone")}`,
    `${row}:3: ${messages.unused("read", "retries")}`,
    `${row}:4: ${messages.unused("wait", "ms")}`,
  ]);
});

test("a test that fills an option counts, and so does what is between a component's tags", () => {
  expect(
    problems({
      [row]: `export function Row({ now, children }: { now?: Date; children?: ReactNode }) { return children; }`,
      [screen]: `const shown = <Row>Milk</Row>;`,
      "packages/ui/src/mobile/rows.spec.tsx": `const shown = <Row now={new Date(0)} />;`,
    }),
  ).toEqual([]);
});

test("accepts a function when some of its calls are out of sight", () => {
  const read = "export function read(path: string, options: { retries?: number } = {}) {}\n";
  for (const caller of [
    "read(path);\nqueue.push(read);",
    "read(path);\nread(...given);",
    "read(path, options);",
    "read(path, { ...options });",
    'import { read as open } from "@quintal/files";\nopen(path, { retries: 2 });\nread(path);',
  ])
    expect(problems({ "packages/files/src/read.ts": read, [screen]: caller })).toEqual([]);
  expect(
    problems({
      [row]: "export function Row({ tone }: { tone?: string }) { return tone; }",
      [screen]: "const shown = <Row />;",
      "apps/capshug/site/src/pages/index.astro": '<Row tone="danger" />',
    }),
  ).toEqual([]);
});

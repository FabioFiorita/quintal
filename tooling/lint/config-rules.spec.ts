import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { maximumHooks } from "./structure-rules.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));

const directory = "config-rule";

interface Scope {
  files: string[];
  rules: Record<string, unknown>;
}

interface Config {
  rules: Record<string, unknown>;
  overrides: Scope[];
}

interface Planted {
  source: string;
  jsx?: boolean;
}

const jsx = (element: string): Planted => ({
  source: `export const Sample = () => ${element};`,
  jsx: true,
});

const planted: Record<string, Planted> = {
  "eslint/complexity": {
    source: `export function count(n: number) { ${"if (n) n--; ".repeat(20)} return n; }`,
  },
  "eslint/max-depth": {
    source: `export function nested(n: number) { ${"if (n) { ".repeat(5)} return n; ${"}".repeat(5)} }`,
  },
  "eslint/max-lines": {
    source: Array.from({ length: 601 }, (_, i) => `export const n${i} = ${i};`).join("\n"),
  },
  "product-rules/no-mutation-cache": {
    source: "queryClient.getMutationCache().subscribe(refresh);",
  },
  "typescript/await-thenable": { source: "export async function sample() {\n  await 1;\n}" },
  "eslint/no-empty": { source: "if (globalThis.name) {\n}" },
  "import-boundaries/imports": { source: 'import { posthog } from "posthog-js";\nposthog;' },
  "product-rules/no-source-comments": {
    source: "// Explain the setup.\nexport const ready = true;",
  },
  "product-rules/no-ad-hoc-timers": { source: "export const later = setTimeout;" },
  "product-rules/scroll-insets": jsx("<ScrollView />"),
  "product-rules/scroll-root": jsx(
    '<View><ScrollView contentInsetAdjustmentBehavior="automatic" /></View>',
  ),
  "product-rules/switch-alignment": {
    source: 'import { Switch } from "react-native";\nexport const Sample = () => <Switch value />;',
    jsx: true,
  },
  "product-rules/sheet-presentation": {
    source: 'export const options = { presentation: "modal" };',
  },
  "product-rules/keyboard-screen": jsx("<KeyboardAvoidingView />"),
  "product-rules/form-main-action": jsx(
    '<ActionScreen><Button label="Save" onPress={() => undefined} /></ActionScreen>',
  ),
  "product-rules/button-loading": jsx(
    '<ActionRow label="Create a password" disabled={addPassword.isPending} onPress={() => undefined} />',
  ),
  "product-rules/no-link-variant": jsx('<Button variant="link">Create an account</Button>'),
  "product-rules/cached-writes": {
    source:
      'import { QueryClient } from "@tanstack/react-query";\nnew QueryClient().setQueryData(["example"], 1);',
  },
  "product-rules/web-forms-use-tanstack-form": jsx("<form />"),
  "product-rules/router-navigate": {
    source: 'import { router } from "expo-router";\nrouter.push("/lists");',
  },
  "product-rules/window-size": {
    source:
      'import { useWindowDimensions } from "react-native";\nexport const useSize = () => useWindowDimensions();',
  },
  "product-rules/no-manual-memo": {
    source: 'import { useMemo } from "react";\nexport const useTotal = () => useMemo(() => 1, []);',
  },
  "product-rules/no-hookless-use-function": { source: "export const useTotal = () => 1;" },
  "product-rules/no-format-to-parts": {
    source: 'export const parts = new Intl.NumberFormat("en").formatToParts(1);',
  },
  "vitest/no-focused-tests": { source: 'import { it } from "vitest";\nit.only("runs", () => {});' },
  "vitest/no-disabled-tests": {
    source: 'import { it } from "vitest";\nit.skip("runs", () => {});',
  },
  "vitest/warn-todo": { source: 'import { it } from "vitest";\nit.todo("runs");' },
  "vitest/no-conditional-tests": {
    source: 'import { it } from "vitest";\nif (globalThis.name) {\n  it("runs", () => {});\n}',
  },
  "no-restricted-globals:setTimeout": { source: "setTimeout(() => undefined, 1);" },
  "no-restricted-globals:setInterval": { source: "setInterval(() => undefined, 1);" },
  "no-restricted-globals:fetch": { source: 'export const load = () => fetch("/lists");' },
  "no-restricted-imports:node:timers": {
    source: 'import { setTimeout } from "node:timers";\nsetTimeout;',
  },
  "no-restricted-imports:timers": { source: 'import { setTimeout } from "timers";\nsetTimeout;' },
  "no-restricted-imports:node:timers/promises": {
    source: 'import { setImmediate } from "node:timers/promises";\nsetImmediate;',
  },
  "no-restricted-imports:timers/promises": {
    source: 'import { setImmediate } from "timers/promises";\nsetImmediate;',
  },
  "no-restricted-imports:@quintal/ui/shadcn/dialog": {
    source:
      'import { DialogContent } from "@quintal/ui/shadcn/dialog";\nexport const Sample = DialogContent;',
  },
  "no-restricted-imports:@quintal/ui/shadcn/dropdown-menu": {
    source:
      'import { DropdownMenuContent } from "@quintal/ui/shadcn/dropdown-menu";\nexport const Sample = DropdownMenuContent;',
  },
  "no-restricted-imports:@quintal/ui/shadcn/button": {
    source: 'import { Button } from "@quintal/ui/shadcn/button";\nexport const Sample = Button;',
  },
  "no-restricted-properties:Date.now": { source: "export const at = Date.now();" },
  "no-restricted-properties:performance.now": { source: "export const at = performance.now();" },
  "no-restricted-properties:toSorted": { source: "export const sorted = [2, 1].toSorted();" },
  "no-restricted-properties:Array.fromAsync": { source: "export const all = Array.fromAsync([]);" },
  "no-restricted-properties:crypto": { source: "export const id = crypto.randomUUID();" },
  "no-restricted-properties:Intl.Segmenter": {
    source: "export const words = new Intl.Segmenter();",
  },
  "no-restricted-properties:Intl.PluralRules": {
    source: "export const format = new Intl.PluralRules();",
  },
  "no-restricted-properties:Intl.RelativeTimeFormat": {
    source: "export const format = new Intl.RelativeTimeFormat();",
  },
  "no-restricted-properties:Intl.ListFormat": {
    source: "export const format = new Intl.ListFormat();",
  },
  "no-restricted-properties:Intl.DisplayNames": {
    source: "export const format = new Intl.DisplayNames('en', { type: 'region' });",
  },
  "no-restricted-properties:Intl.DurationFormat": {
    source: "export const format = new Intl.DurationFormat();",
  },
  "no-restricted-properties:RegExp.escape": { source: 'export const dot = RegExp.escape(".");' },
  "test-rules/no-test-overrides": {
    source: 'import { test } from "vitest";\ntest("runs", () => {}, 500);',
  },
  "test-rules/no-sleep-helpers": { source: "await sleep(100);" },
  "test-rules/no-wall-clock": { source: "export const at = new Date();" },
  "jsx-a11y/alt-text": jsx('<img src="/tally.png" />'),
  "jsx-a11y/anchor-has-content": jsx('<a href="/lists" />'),
  "jsx-a11y/anchor-is-valid": jsx('<a href="javascript:void(0)">Lists</a>'),
  "jsx-a11y/aria-props": jsx('<div aria-labeledby="title">Lists</div>'),
  "jsx-a11y/aria-proptypes": jsx('<div aria-hidden="yes">Lists</div>'),
  "jsx-a11y/aria-role": jsx('<div role="datepicker">Lists</div>'),
  "jsx-a11y/aria-unsupported-elements": jsx('<meta aria-hidden="true" />'),
  "jsx-a11y/click-events-have-key-events": jsx("<div onClick={() => undefined}>Lists</div>"),
  "jsx-a11y/control-has-associated-label": jsx('<button type="button" />'),
  "jsx-a11y/heading-has-content": jsx("<h1 />"),
  "jsx-a11y/label-has-associated-control": jsx("<label>Name</label>"),
  "jsx-a11y/no-aria-hidden-on-focusable": jsx(
    '<button type="button" aria-hidden="true">Add</button>',
  ),
  "jsx-a11y/no-autofocus": jsx('<input aria-label="Name" autoFocus />'),
  "jsx-a11y/no-noninteractive-element-interactions": jsx(
    "<li onClick={() => undefined}>Lists</li>",
  ),
  "jsx-a11y/no-noninteractive-tabindex": jsx("<p tabIndex={0}>Lists</p>"),
  "jsx-a11y/no-redundant-roles": jsx('<button type="button" role="button">Add</button>'),
  "jsx-a11y/no-static-element-interactions": jsx("<div onClick={() => undefined}>Lists</div>"),
  "jsx-a11y/role-has-required-aria-props": jsx('<span role="checkbox">Done</span>'),
  "jsx-a11y/role-supports-aria-props": jsx('<a href="/lists" aria-checked="true">Lists</a>'),
  "jsx-a11y/tabindex-no-positive": jsx("<span tabIndex={1}>Lists</span>"),
  "typescript/no-explicit-any": { source: "export const total: any = 1;" },
  "typescript/no-floating-promises": { source: "Promise.resolve();" },
  "typescript/no-misused-promises": {
    source: "[1].forEach(async () => {\n  await Promise.resolve();\n});",
  },
  "typescript/switch-exhaustiveness-check": {
    source:
      'export function sample(kind: "list" | "item") {\n  switch (kind) {\n    case "list":\n      return 1;\n  }\n  return 2;\n}',
  },
  "typescript/no-unnecessary-type-assertion": {
    source: 'const name: string = "Lists";\nexport const title = name as string;',
  },
  "typescript/no-deprecated": {
    source: "/** @deprecated */\nconst total = () => 1;\nexport const sum = total();",
  },
  "react/rules-of-hooks": {
    source:
      'import { useState } from "react";\nexport function useTotal(ready: boolean) {\n  return ready ? useState(1) : null;\n}',
  },
  "react/exhaustive-deps": {
    source:
      'import { useEffect } from "react";\nexport function useTitle(title: string) {\n  useEffect(() => {\n    document.title = title;\n  }, []);\n}',
  },
  "react/jsx-key": jsx('<ul>{["a"].map((name) => <li>{name}</li>)}</ul>'),
  "react/globals": {
    source: "let total = 0;\nexport function Sample() {\n  total = 1;\n  return <p>Lists</p>;\n}",
    jsx: true,
  },
  "react/immutability": {
    source:
      'export function Sample({ list }: { list: { name: string } }) {\n  list.name = "Lists";\n  return <p>{list.name}</p>;\n}',
    jsx: true,
  },
  "react/purity": {
    source: "export function Sample() {\n  return <p>{Date.now()}</p>;\n}",
    jsx: true,
  },
  "react/refs": {
    source:
      'import { useRef } from "react";\nexport function Sample() {\n  const name = useRef("Lists");\n  return <p>{name.current}</p>;\n}',
    jsx: true,
  },
  "react/set-state-in-effect": {
    source:
      'import { useEffect, useState } from "react";\nexport function Sample({ name }: { name: string }) {\n  const [shown, setShown] = useState("");\n  useEffect(() => {\n    setShown(name);\n  }, [name]);\n  return <p>{shown}</p>;\n}',
    jsx: true,
  },
  "react/set-state-in-render": {
    source:
      'import { useState } from "react";\nexport function Sample() {\n  const [shown, setShown] = useState(1);\n  setShown(2);\n  return <p>{shown}</p>;\n}',
    jsx: true,
  },
  "react/static-components": {
    source: "export function Sample() {\n  const Row = () => <p>Lists</p>;\n  return <Row />;\n}",
    jsx: true,
  },
  "react/error-boundaries": {
    source:
      "function Row() {\n  return <p>Lists</p>;\n}\nexport function Sample() {\n  try {\n    return <Row />;\n  } catch {\n    return null;\n  }\n}",
    jsx: true,
  },
  "react/incompatible-library": {
    source:
      'import { useVirtualizer } from "@tanstack/react-virtual";\nexport function Sample() {\n  const rows = useVirtualizer({ count: 1, getScrollElement: () => null, estimateSize: () => 1 });\n  return <p>{rows.getTotalSize()}</p>;\n}',
    jsx: true,
  },
  "react/unsupported-syntax": {
    source: 'export function Sample() {\n  return <p>{eval("1")}</p>;\n}',
    jsx: true,
  },
  "react/todo": {
    source:
      'export function Sample({ load }: { load: () => string }) {\n  let name = "";\n  try {\n    name = load();\n  } finally {\n    name += "!";\n  }\n  return <p>{name}</p>;\n}',
    jsx: true,
  },
  "react/no-deriving-state-in-effects": {
    source:
      'import { useEffect, useState } from "react";\nexport function Sample({ first, last }: { first: string; last: string }) {\n  const [name, setName] = useState("");\n  useEffect(() => {\n    setName(`${first} ${last}`);\n  }, [first, last]);\n  return <p>{name}</p>;\n}',
    jsx: true,
  },
  "shadcn/no-raw-colors": jsx('<p className="text-red-500">Lists</p>'),
  "shadcn/no-inline-styles": jsx("<p style={{ padding: 4 }}>Lists</p>"),
  "shadcn/no-unknown-classes": jsx('<p className="rounded-huge">Lists</p>'),
  "shadcn/require-static-classes": {
    source:
      'import { Card } from "./ui/card.tsx";\nexport const Sample = () => <Card className={`p-2 ${globalThis.name}`} />;',
    jsx: true,
  },
  "shadcn/no-arbitrary-values": jsx('<p className="text-[#ff0000]">Lists</p>'),
  "structure-rules/main-component-first": {
    source:
      "function Row() {\n  return <p>Lists</p>;\n}\nexport function Sample() {\n  return <Row />;\n}",
    jsx: true,
  },
  "structure-rules/component-hooks": {
    source: `import { useId } from "react";\nexport function Sample() {\n${"  useId();\n".repeat(maximumHooks + 1)}  return <p>Lists</p>;\n}`,
    jsx: true,
  },
  "structure-rules/no-version-math": {
    source: "export const next = (list: { version: number }) => list.version + 1;",
  },
  "ui-rules/no-dashes": { source: 'export default { lead: "Lists — and more" };' },
  "ui-rules/no-semicolons": { source: 'export default { lead: "It saves; it syncs" };' },
  "ui-rules/no-middle-dots": { source: 'export const detail = `${"08:00"} · 1 pill`;' },
  "ui-rules/no-generic-labels": { source: 'export default { submit: "Submit" };' },
  "ui-rules/no-ai-vocabulary": { source: 'export default { lead: "A seamless list" };' },
  "ui-rules/no-label-arrows": { source: 'export default { pricing: "See pricing →" };' },
  "ui-rules/no-eyebrows": jsx('<p className="text-xs uppercase tracking-widest">Lists</p>'),
  "ui-rules/no-pulse": jsx('<span className="size-2 animate-pulse rounded-full" />'),
  "ui-rules/no-edge-stripes": jsx('<div className="border-l-4 border-primary">Lists</div>'),
  "ui-rules/no-raw-colors": { source: 'export const accent = "#ff6600";' },
  "ui-rules/icon-buttons": jsx('<Button size="icon-sm" title="Search">S</Button>'),
  "ui-rules/no-dialog-cancel": jsx("<DialogFooter><Button>Cancel</Button></DialogFooter>"),
  "ui-rules/no-form-autofocus": jsx("<FormScreen><TextField autoFocus /></FormScreen>"),
  "ui-rules/no-pill-controls": jsx('<Pressable className="rounded-full px-3" />'),
};

const entryLists: Record<string, (options: Record<string, unknown>) => string[]> = {
  "no-restricted-globals": (options) =>
    (options["globals"] as { name: string }[]).map(({ name }) => name),
  "no-restricted-imports": (options) => [
    ...((options["paths"] ?? []) as { name: string }[]).map(({ name }) => name),
    ...((options["patterns"] ?? []) as { group: string[] }[]).flatMap(({ group }) => group),
  ],
};

function entries(rule: string, setting: unknown): string[] {
  const [, ...options] = Array.isArray(setting) ? setting : [setting];
  if (rule === "no-restricted-properties")
    return (options as { object?: string; property?: string }[]).map(
      ({ object, property }) => `${rule}:${[object, property].filter(Boolean).join(".")}`,
    );
  const list = entryLists[rule];
  if (!list) return [rule];
  return list(options[0] as Record<string, unknown>).map((name) => `${rule}:${name}`);
}

function appPart(glob: string): string {
  const part = /^apps\/\*\/(?:\{([^,}]+)|([^/{*]+)\/)/.exec(glob);
  return part?.[1] ?? part?.[2] ?? "site";
}

function samplePath(glob: string, needsJsx: boolean): string {
  const spec = glob.includes(".spec.") ? ".spec" : "";
  const extension = needsJsx || glob.endsWith(".tsx") ? "tsx" : "ts";
  const packageFolder = /^packages\/\*\/src\/((?:[^/*{]+\/)*)\*\*/.exec(glob)?.[1] ?? "";
  const base = glob.startsWith("packages/")
    ? `packages/${directory}/src/${packageFolder}`.replace(/\/$/, "")
    : glob.startsWith("apps/")
      ? `apps/${directory}/${appPart(glob)}/src`
      : directory;
  const name = glob.endsWith("*.pure}.ts") ? "sample.pure" : `sample${spec}`;
  return `${base}/${name}.${extension}`;
}

function cases() {
  const config = JSON.parse(readFileSync(join(root, ".oxlintrc.json"), "utf8")) as Config;
  const scopes: Scope[] = [{ files: ["**/*"], rules: config.rules }, ...config.overrides];
  return scopes.flatMap(({ files, rules }) =>
    Object.entries(rules)
      .filter(([, setting]) => (Array.isArray(setting) ? setting[0] : setting) !== "off")
      .flatMap(([rule, setting]) => entries(rule, setting))
      .flatMap((entry) =>
        files.map((glob) => ({
          entry,
          glob,
          rule: entry.split(":")[0]?.split("/").at(-1) ?? entry,
          path: samplePath(glob, planted[entry]?.jsx === true),
        })),
      ),
  );
}

test("every rule in .oxlintrc.json has a planted violation", () => {
  const configured = new Set(cases().map(({ entry }) => entry));
  expect([...configured].filter((entry) => !planted[entry])).toEqual([]);
  expect(Object.keys(planted).filter((entry) => !configured.has(entry))).toEqual([]);
});

function lintFiles(files: { path: string; source: string }[], args: string[]) {
  const fixture = mkdtempSync(join(tmpdir(), "config-rules-"));
  try {
    for (const shared of [".oxlintrc.json", "tooling/lint"])
      cpSync(join(root, shared), join(fixture, shared), { recursive: true });
    for (const packages of ["node_modules", "tooling/node_modules"])
      symlinkSync(join(root, packages), join(fixture, packages));
    for (const { path, source } of files) {
      mkdirSync(dirname(join(fixture, path)), { recursive: true });
      writeFileSync(join(fixture, path), source);
    }
    const result = spawnSync(
      process.execPath,
      [
        oxlint,
        ...args,
        "--format",
        "unix",
        ...files.map(({ path }) => path).filter((path) => !path.endsWith(".json")),
      ],
      { cwd: fixture, encoding: "utf8" },
    );
    expect(result.stderr).toBe("");
    return result.stdout.split("\n");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

const reports = (lines: string[], path: string, rule: string) =>
  lines.some((line) => line.startsWith(`${path}:`) && line.includes(`(${rule})]`));

test("each configured rule reports its planted violation in every scope it covers", () => {
  const written = cases().map((sample, index) => ({
    ...sample,
    path: sample.path.replace(/sample(\.spec)?\./, `sample-${index}$1.`),
    source: planted[sample.entry]?.source ?? "",
  }));
  for (const { glob, path } of written)
    expect(matchesGlob(path, glob), `${path} should match ${glob}`).toBe(true);
  const lines = lintFiles(written, ["--disable-nested-config"]);
  const missing = written
    .filter(({ path, rule }) => !reports(lines, path, rule))
    .map(({ entry, glob }) => `${entry} in ${glob}`);
  expect(missing, lines.join("\n")).toEqual([]);
});

test("product rules that cover apps also cover shared code in packages/", () => {
  const config = JSON.parse(readFileSync(join(root, ".oxlintrc.json"), "utf8")) as Config;
  const uncovered = config.overrides
    .filter(({ rules }) =>
      Object.keys(rules).some(
        (rule) =>
          rule !== "product-rules/no-mutation-cache" &&
          /^(?:product-rules|jsx-a11y|shadcn)\//.test(rule),
      ),
    )
    .filter(({ files }) => !files.some((glob) => glob.startsWith("packages/")))
    .map(({ files }) => files.join(", "));
  expect(uncovered).toEqual([]);
});

test("the repository lint ignores an app folder's own config that turns rules off", () => {
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  };
  const passes = (manifest.scripts["lint"] ?? "").split("&&").map((pass) => pass.trim());
  const main = passes.find((pass) => /^oxlint(?:\s|$)/.test(pass) && !pass.includes(" -c "));
  expect(main, "package.json lint runs oxlint with the root config").toBeDefined();
  const source = `apps/${directory}/site/src/ready.ts`;
  const lines = lintFiles(
    [
      {
        path: `apps/${directory}/site/.oxlintrc.json`,
        source: JSON.stringify({ rules: { "product-rules/no-source-comments": "off" } }),
      },
      { path: source, source: "// Explain the setup.\nexport const ready = true;" },
    ],
    (main ?? "").split(/\s+/).slice(1),
  );
  expect(reports(lines, source, "no-source-comments"), lines.join("\n")).toBe(true);
});

test("the Hermes rule covers every workspace package the mobile apps bundle", () => {
  const config = JSON.parse(readFileSync(join(root, ".oxlintrc.json"), "utf8")) as Config;
  const hermes = config.overrides.find(({ rules }) =>
    JSON.stringify(rules["no-restricted-properties"] ?? []).includes("toSorted"),
  );
  expect(hermes, ".oxlintrc.json restricts what Hermes lacks").toBeDefined();
  const mobileApps = readdirSync(join(root, "apps")).filter((product) =>
    existsSync(join(root, "apps", product, "mobile/package.json")),
  );
  const bundled = mobileApps.flatMap((product) => {
    const manifest = JSON.parse(
      readFileSync(join(root, "apps", product, "mobile/package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    const workspace = Object.entries(manifest.dependencies ?? {})
      .filter(([, version]) => version.startsWith("workspace:"))
      .map(([name]) => name);
    const parts = workspace
      .filter((name) => name.startsWith(`@${product}/`))
      .map((name) => name.replace(`@${product}/`, ""));
    const shared = workspace
      .filter((name) => !name.startsWith(`@${product}/`))
      .flatMap((name) => {
        const directory = `packages/${name.split("/").at(-1)}`;
        const { exports } = JSON.parse(
          readFileSync(join(root, directory, "package.json"), "utf8"),
        ) as { exports: Record<string, string> };
        return Object.entries(exports)
          .filter(
            ([entry]) =>
              !entry.endsWith("/server") &&
              !entry.endsWith("/testing") &&
              !entry.endsWith("/web") &&
              !entry.startsWith("./web/") &&
              !entry.startsWith("./server/") &&
              !entry.startsWith("./build/") &&
              !entry.startsWith("./shadcn/"),
          )
          .map(([, target]) => join(directory, dirname(target), "sample.ts"));
      });
    const clientManifest = join(root, "apps", product, "client/package.json");
    const client = (
      existsSync(clientManifest) ? JSON.parse(readFileSync(clientManifest, "utf8")) : {}
    ) as { dependencies?: Record<string, string> };
    const serverRules = Object.hasOwn(client.dependencies ?? {}, `@${product}/server`)
      ? [
          `apps/${product}/server/domain.ts`,
          `apps/${product}/server/src/features/sample/domain.ts`,
          `apps/${product}/server/src/features/sample/rules.pure.ts`,
        ]
      : [];
    return [
      ...["mobile", ...parts].map((part) => `apps/${product}/${part}/src/sample.ts`),
      ...shared,
      ...serverRules,
    ];
  });
  expect(mobileApps.length).toBeGreaterThan(0);
  expect(bundled.filter((path) => !hermes!.files.some((glob) => matchesGlob(path, glob)))).toEqual(
    [],
  );
});

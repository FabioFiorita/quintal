import { expect, test } from "vitest";
import { commentProblems } from "./no-comments.ts";

test.each([
  ["web/src/line.ts", "export const ready = true; // Work around startup."],
  ["web/src/view.tsx", "export const view = <div>{/* Render after startup. */}</div>;"],
  ["web/src/off.ts", "/* oxlint-disable */\nexport const later = setTimeout;"],
  ["tooling/verify/web.ts", "/** How long it waits. */\nexport const wait = 1;"],
  ["site/src/setup.astro", "---\n// Explain the setup.\n---\n<div />"],
  ["site/src/markup.astro", "---\nconst a = 1;\n---\n<!-- The hero. -->\n<div />"],
  ["site/src/client.astro", "<div />\n<script>\n  start(); // Once.\n</script>"],
  ["web/index.html", "<body><!-- The app. --></body>"],
  ["web/src/theme.css", '@source "../**/*.tsx";\na { color: red } /* Brand. */'],
  ["server/wrangler.jsonc", '{ "url": "https://a.b/*", // The address.\n }'],
  ["server/migrations/1.sql", "SELECT '--'; -- Keeps the order."],
  [".github/workflows/check.yml", "steps:\n  - run: |\n      # Install first.\n      pnpm i"],
  ["pnpm-workspace.yaml", 'name: "a # b" # Why.'],
  ["Kit/Sources/Siri.swift", 'let url = "https://a.b" /// Where Siri asks.'],
  ["pods.rb", 'pod "Kit" # The kit.'],
])("refuses a comment in %s", (path, source) => {
  expect(commentProblems(path, source)).toHaveLength(1);
});

test.each([
  ["web/src/url.ts", 'export const url = "https://a.b"; export const glob = "/* */";'],
  ["web/src/env.d.ts", '/// <reference types="vite/client" />'],
  ["daemon/src/cli.ts", "#!/usr/bin/env node\nexport const ready = true;"],
  ["web/src/theme.css", '@source "../**/*.{ts,tsx}";\na { background: url(data:a/*b) }'],
  ["server/migrations/1.sql", "SELECT 1;\n--> statement-breakpoint\nSELECT 2;"],
  [
    ".github/workflows/check.yml",
    `      - uses: actions/checkout@${"3d".repeat(20)} # v7.0.1\n      - run: echo "\${name#v}" "# no"`,
  ],
  ["Kit/Package.swift", '// swift-tools-version: 6.0\nlet url = "https://a.b"'],
  ["web/src/routeTree.gen.ts", "/* eslint-disable */"],
])("leaves what isn't a comment in %s", (path, source) => {
  expect(commentProblems(path, source)).toEqual([]);
});

test("a new kind of file fails until someone says how to read it", () => {
  expect(() => commentProblems("android/src/Widget.kt", "// Hello")).toThrow("Add .kt to readers");
});

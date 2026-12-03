import { expect, test } from "vitest";
import { lintAppSnippets } from "./lint-snippet.ts";

const rejected = {
  "web/src/line.ts": [
    "// Work around startup ordering.\nexport const ready = true;",
    "code comments",
  ],
  "web/src/view.tsx": [
    "export const view = <div>{/* Render after startup. */}</div>;",
    "code comments",
  ],
  "desktop/src/prose.mjs": [
    "/** Describes what the code does. */\nexport const ready = true;",
    "code comments",
  ],
  "desktop/src/typed-prose.mjs": [
    "/** @param {URL} url - Work around the caller. */\nexport const location = (url) => url.href;",
    "code comments",
  ],
  "site/src/comment.astro": ["---\n// Explain the setup.\n---\n<div />", "code comments"],
  "web/src/later.ts": ["export const later = setTimeout;", "scheduler"],
  "mobile/src/frame.ts": ["export const nextFrame = window['requestAnimationFrame'];", "scheduler"],
  "web/src/idle.ts": ["export const { requestIdleCallback: whenIdle } = globalThis;", "scheduler"],
  "desktop/src/poll.mjs": ["export const poll = global.setInterval;", "scheduler"],
  "desktop/src/sleep.mjs": [
    'export { setTimeout as sleep } from "node:timers/promises";',
    "scheduler",
  ],
  "mobile/src/form.tsx": [
    'import { ScrollView } from "react-native";\nexport const Form = () => <ScrollView className="flex-1" />;',
    "contentInsetAdjustmentBehavior",
  ],
  "mobile/src/list.tsx": [
    'import { FlatList } from "react-native";\nexport const List = () => <FlatList data={[]} renderItem={() => null} contentInsetAdjustmentBehavior="never" />;',
    "contentInsetAdjustmentBehavior",
  ],
  "site/src/later.astro": [
    "<script>window.setTimeout(() => console.log('later'), 100);</script>",
    "scheduler",
  ],
} satisfies Record<string, [string, string]>;

test("product lint rejects prose and ad hoc scheduling", () => {
  const sources = Object.fromEntries(
    Object.entries(rejected).map(([path, [source]]) => [path, source]),
  );
  const result = lintAppSnippets(sources);
  expect(result.status, result.stdout).toBe(1);
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  for (const [path, [, message]] of Object.entries(rejected)) {
    expect(
      diagnostics.find((line) => line.includes(`${path}:`) && line.includes(message)),
      result.stdout,
    ).toBeDefined();
  }
});

test("product lint preserves tooling, compiler directives and local timer-shaped APIs", () => {
  const result = lintAppSnippets({
    "mobile/scripts/android.ts": 'export { setTimeout as backoff } from "node:timers/promises";',
    "server/scripts/cli.mjs": '#!/usr/bin/env node\nconsole.log("running");',
    "desktop/src/main.mjs": "/** @param {URL} url */\nexport const location = (url) => url.href;",
    "desktop/src/preload.cjs": '/** @type {string} */\nexports.name = "example";',
    "web/src/env.d.ts": '/// <reference types="vite/client" />',
    "web/src/abort.ts": "export const deadline = AbortSignal.timeout(500);",
    "web/src/shadow.ts": "export const start = (setTimeout: () => void) => setTimeout();",
    "web/src/owner.ts":
      "export const start = (clock: { setInterval(): void }) => clock.setInterval();",
    "web/src/string.ts": 'export const literal = "/* oxlint-disable */";',
    "mobile/src/form.tsx":
      'import { ScrollView } from "react-native";\nexport const Form = () => <ScrollView contentInsetAdjustmentBehavior="automatic" />;',
  });
  expect(result.status, result.stdout).toBe(0);
});

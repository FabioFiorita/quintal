import { expect, test } from "vitest";
import { lintAppSnippets } from "./lint-snippet.ts";

const rejected = {
  "mobile/src/features/analytics.ts": [
    'import "@example/analytics/adapter";',
    "src/integrations/analytics",
  ],
  "mobile/src/features/design.ts": ['import "@expo/ui";', "src/ui"],
  "mobile/src/features/styles.ts": ['export { StyleSheet } from "react-native";', "src/ui"],
  "web/src/features/posthog.ts": ['import "posthog-js/no-external";', "analytics/posthog.ts"],
  "mobile/src/features/posthog.ts": ['import "posthog-react-native";', "analytics/posthog.ts"],
  "web/src/features/export.ts": ['window["helloPlatform"];', "Only src/integrations/platform"],
  "web/src/features/direct.ts": [
    "export const { helloPlatform } = window;",
    "Only src/integrations/platform",
  ],
  "web/src/i18n.ts": ['import "react-i18next";', "product's i18n package"],
  "web/src/ui/contract.ts": ['import "@example/contracts";', "Keep src/ui generic"],
  "web/src/ui/client.ts": ['import "@example/client/local";', "Keep src/ui generic"],
  "web/src/ui/feature.ts": ['import "../features/greetings";', "Keep src/ui generic"],
  "server/drizzle/routes.ts": ['import "drizzle-orm/d1";', "tables.ts and store.ts"],
  "server/drizzle/app.ts": ['import "@example/DRIZZLE-ORM";', "tables.ts and store.ts"],
  "server/hono/nested-store.ts": ['import "@example/hono";', "routes.ts, app.ts and worker.ts"],
  "server/hono/store.ts": ['import "hono/http-exception";', "routes.ts, app.ts and worker.ts"],
  "server/hono/routes.ts": ['import "hono/client";', "apps/*/client"],
  "server/impure/domain.ts": ['export type { Input } from "zod";', "Use routes.ts for contracts"],
  "server/impure/parser.pure.ts": [
    'import "./routes.ts";',
    "other domain.ts files and .pure.ts helpers",
  ],
  "client/server-value.ts": ['import "@example/server";', "only types from the server package"],
  "client/server-dynamic.ts": [
    'export const server = () => import("@example/server");',
    "only types from the server package",
  ],
  "client/server-test.spec.ts": ['import "@example/server";', "only types from the server package"],
  "client/server-testing.ts": [
    'import "@example/server/testing";',
    "server/testing entry is for specs",
  ],
  "site/rpc.ts": ['export * from "hono/client";', "apps/*/client"],
  "web/routes/transport.ts": ['import "hono";', "@<product>/client"],
  "mobile/routes/transport.ts": ['import "@hono/zod-openapi";', "@<product>/client"],
  "web/routes/design.ts": ['export const ui = import("@ui-sdk/react/button");', "src/ui"],
  "web/routes/effects.ts": ['export { useEffect as sync } from "react";', "useSyncExternalStore"],
  "mobile/routes/memo.ts": [
    'import { useCallback } from "react"; export const memo = useCallback;',
    "React Compiler",
  ],
} satisfies Record<string, [string, string]>;

const accepted = {
  "web/src/integrations/analytics/adapter.ts": 'import "@example/analytics/adapter";',
  "mobile/src/ui/field.ts": 'export { StyleSheet } from "react-native";',
  "mobile/src/ui/button.ts": 'import "@expo/ui";',
  "web/src/integrations/analytics/posthog.ts": 'import "posthog-js/no-external";',
  "mobile/src/integrations/analytics/posthog.ts": 'import "posthog-react-native";',
  "web/src/integrations/platform/desktop.ts": "export const bridge = window.helloPlatform;",
  "i18n/src/index.ts": 'import "i18next";',
  "server/db/tables.ts": 'import "drizzle-orm/sqlite-core";',
  "server/db/store.ts": 'import "drizzle-orm/d1";',
  "server/http/routes.ts": 'import "hono/http-exception";',
  "server/app.ts": 'import "@hono/zod-openapi";',
  "server/worker.ts": 'import "hono";',
  "server/pure/domain.ts": 'import "./parser.pure.ts";',
  "server/pure/parser.pure.ts": 'import "../domain.ts";',
  "client/server-type.ts": 'import type { App } from "@example/server"; export type Probe = App;',
  "client/server-inline.ts": 'import { type App } from "@example/server"; export type Probe = App;',
  "client/server-reexport.ts": 'export type { App } from "@example/server";',
  "client/server-reexport-inline.ts": 'export { type App } from "@example/server";',
  "client/testing.spec.ts": 'import "@example/server/testing";',
  "client/rpc.ts": 'import "hono/client";',
  "web/routes/client.ts": 'import "@example/client";',
  "mobile/routes/client.ts": 'import "@example/client";',
  "web/src/ui/button.ts": 'import "@ui-sdk/react/button";',
  "web/src/ui/hooks/layout.ts": 'export { useEffect } from "react";',
  "mobile/src/ui/hooks/layout.ts": 'export { useMemo } from "react";',
};

test("the import boundary table rejects each forbidden import", () => {
  const snippets = Object.fromEntries(
    Object.entries(rejected).map(([path, [source]]) => [path, source]),
  );
  const result = lintAppSnippets(snippets);
  expect(result.status, result.stdout).toBe(1);
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  expect(diagnostics).toHaveLength(Object.keys(rejected).length);
  for (const [path, [, message]] of Object.entries(rejected)) {
    expect(diagnostics.find((line) => line.includes(`${path}:`))).toContain(message);
  }
});

test("each import boundary allows its permitted forms", () => {
  const result = lintAppSnippets(accepted);
  expect(result.status, result.stdout).toBe(0);
});

test("the test-file timer restriction still applies under server, client and web", () => {
  const source =
    'import { setTimeout } from "node:timers/promises"; export const pause = setTimeout;';
  const result = lintAppSnippets({
    "server/timer.spec.ts": source,
    "client/timer.spec.ts": source,
    "web/timer.spec.ts": source,
  });
  expect(result.status, result.stdout).toBe(1);
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  expect(diagnostics).toHaveLength(3);
  for (const diagnostic of diagnostics) {
    expect(diagnostic).toContain("eslint(no-restricted-imports)");
  }
});

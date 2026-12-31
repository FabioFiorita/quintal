import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const rejected = {
  "site/src/pages/reset.astro": [
    '---\nimport "@quintal/auth/server";\n---\n<p>Reset</p>',
    "Marketing sites",
  ],
  "site/src/account.ts": [
    'export type { AccountPages } from "@quintal/auth/web";',
    "Marketing sites",
  ],
  "site/src/lists.ts": ['import "@example/client";', "Marketing sites"],
  "mobile/src/features/analytics.ts": [
    'import "@example/analytics/adapter";',
    "src/integrations/analytics",
  ],
  "mobile/src/features/design.ts": ['import "@expo/ui";', "src/ui"],
  "mobile/src/features/styles.ts": ['export { StyleSheet } from "react-native";', "src/ui"],
  "mobile/src/ui/words.tsx": [
    'import { Text } from "react-native";',
    "Every phone app writes words with Text",
  ],
  "mobile/src/ui/spinning.tsx": [
    'import { ActivityIndicator } from "react-native";',
    "waits with Loading",
  ],
  "mobile/src/ui/glyph.tsx": [
    'import { Check } from "lucide-react-native";',
    "Draw an icon with Icon",
  ],
  "mobile/src/ui/list-screen.tsx": [
    'import { KeyboardStickyView } from "react-native-keyboard-controller";',
    "packages/ui/src/mobile/keyboard-screen.tsx",
  ],
  "mobile/src/ui/heart.tsx": [
    'import Animated, { useSharedValue } from "react-native-reanimated";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "mobile/src/features/onboarding/welcome.tsx": [
    'import * as Reanimated from "react-native-reanimated";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "mobile/src/ui/worklet.ts": [
    'import { scheduleOnRN } from "react-native-worklets";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "mobile/src/ui/fade.tsx": ['import { Animated } from "react-native";', "ignore reduced motion"],
  "mobile/src/features/list/row.tsx": [
    'import { LayoutAnimation as Layout } from "react-native";',
    "ignore reduced motion",
  ],
  "mobile/src/ui/form.tsx": [
    'import { KeyboardAvoidingView as Avoiding } from "react-native";',
    "animates after the keyboard",
  ],
  "mobile/src/features/lists/page.tsx": [
    'import { Loading } from "../../ui/index.ts";',
    "Return NotLoaded from src/ui",
  ],
  "mobile/src/features/tags/tag-sheet.tsx": [
    'import { Alert } from "react-native";',
    "Ask before doing something with useAskFirst",
  ],
  "mobile/src/ui/button.tsx": [
    'export { Button } from "@quintal/ui/shadcn/button";',
    "Use the phone parts from @quintal/ui/mobile",
  ],
  "web/src/integrations/analytics/posthog.ts": [
    'import "posthog-js/no-external";',
    "packages/integrations/src/web/posthog.ts",
  ],
  "web/src/integrations/startup.ts": [
    'export { createPostHogAnalytics } from "@quintal/integrations/web/posthog";',
    "Every web app starts the same way",
  ],
  "web/src/app.tsx": [
    'export { parseSearchWith } from "@tanstack/react-router";',
    "routerDefaults from @quintal/web",
  ],
  "mobile/src/integrations/startup.ts": [
    'import "posthog-react-native";',
    "startPhoneIntegrations from @quintal/phone",
  ],
  "server/src/worker.ts": [
    'import { PostHog } from "posthog-node";',
    "packages/integrations/src/server/posthog.ts",
  ],
  "web/src/features/paywall/screen.tsx": [
    'import "@revenuecat/purchases-js";',
    "purchases/revenuecat.ts",
  ],
  "mobile/src/features/paywall/screen.tsx": [
    'import "react-native-purchases-ui";',
    "purchases/revenuecat.ts",
  ],
  "mobile/src/integrations/purchases/revenuecat.ts": [
    'import "react-native-purchases";',
    "packages/subscriptions/src/mobile/purchases/revenuecat.ts",
  ],
  "mobile/src/features/ai-add/reading.tsx": [
    'import { chat } from "@tanstack/ai";',
    "@quintal/ai/server",
  ],
  "server/src/features/medicines/draft.ts": [
    'import type { AnyTextAdapter } from "@tanstack/ai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/lists/describe.ts": [
    'import "@anthropic-ai/sdk";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "mobile/src/integrations/speech/expo.ts": [
    'import "expo-speech-recognition";',
    "packages/integrations/src/speech/mobile.ts",
  ],
  "web/src/start.ts": ['import "@quintal/phone";', "React Native screens and parts"],
  "web/src/integrations/speech.ts": [
    'export { createExpoSpeech } from "@quintal/integrations/speech/mobile";',
    "packages/phone/src/mobile/start-integrations.ts",
  ],
  "mobile/src/integrations/speech.ts": [
    'export { createWebSpeech } from "@quintal/integrations/speech/web";',
    "only web apps (apps/*/web",
  ],
  "mobile/src/integrations/sign-in/google.ts": [
    'import { GoogleSignin } from "@react-native-google-signin/google-signin";',
    "packages/auth/src/native-sign-in/mobile.ts",
  ],
  "web/src/integrations/sign-in.ts": [
    'export { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";',
    "packages/phone/src/mobile/start-app-integrations.ts",
  ],
  "mobile/src/integrations/review/expo.ts": [
    'import "expo-store-review";',
    "packages/integrations/src/review/mobile.ts",
  ],
  "web/src/integrations/review.ts": [
    'export { createExpoStoreReview } from "@quintal/integrations/review/mobile";',
    "only phone apps (apps/*/mobile) import it",
  ],
  "mobile/src/ui/window.ts": [
    'import { setBackgroundColorAsync } from "expo-system-ui";',
    "packages/ui/src/ui/hooks/use-window-background.ts",
  ],
  "mobile/src/integrations/haptics/local.ts": [
    'import "expo-haptics";',
    "packages/integrations/src/haptics/mobile.ts",
  ],
  "web/src/integrations/haptics.ts": [
    'export { createExpoHaptics } from "@quintal/integrations/haptics/mobile";',
    "packages/phone/src/mobile/start-app-integrations.ts",
  ],
  "mobile/src/integrations/photo-picker/local.ts": [
    'import "expo-image-picker";',
    "src/integrations/photo-picker/expo.ts",
  ],
  "mobile/src/features/history/reports.tsx": ['import "expo-sharing";', "share/expo.ts"],
  "mobile/src/features/today/screen.tsx": [
    'import { getPermissionsAsync } from "expo-notifications";',
    "src/integrations/notifications/expo.ts",
  ],
  "mobile/src/features/import/find.ts": [
    'import "expo-sqlite";',
    "packages/import/src/device/mobile.ts",
  ],
  "mobile/src/features/import/screen.tsx": [
    'import "@quintal/import/device/mobile";',
    "oldAppData integration",
  ],
  "mobile/src/features/lists/screen.tsx": [
    'import "expo-network";',
    "packages/api/src/mobile/offline.ts",
  ],
  "mobile/src/app/_layout.tsx": [
    'import "@react-native-async-storage/async-storage";',
    "@quintal/api/mobile",
  ],
  "mobile/src/integrations/purchases/local.ts": [
    'import "react-native-purchases";',
    "purchases/revenuecat.ts",
  ],
  "web/src/i18n.ts": ['import "react-i18next";', "product's i18n package"],
  "web/src/ui/contract.ts": ['import "@example/contracts";', "Keep src/ui generic"],
  "web/src/ui/feature.ts": ['import "../features/greetings";', "Keep src/ui generic"],
  "server/drizzle/routes.ts": ['import "drizzle-orm/d1";', "tables.ts and store.ts"],
  "server/src/features/medicines/routes/take.ts": [
    'import { takeDoses } from "../doses/domain.ts";',
    "Call the whole change from src/actions",
  ],
  "server/hono/store.ts": ['import "hono/http-exception";', "Only route files, src/http, app.ts"],
  "server/src/features/waitlist/routes.ts": ['import "hono";', "routes/<endpoint>.ts"],
  "server/src/features/waitlist/routes/join.ts": ['import "hono/client";', "apps/*/client"],
  "server/impure/domain.ts": [
    'export type { Input } from "zod";',
    "Use a route file in routes/ for schemas",
  ],
  "server/impure/parser.pure.ts": [
    'import "./routes.ts";',
    "other domain.ts files and .pure.ts helpers",
  ],
  "server/schema/domain.ts": [
    'import { listSchema } from "@example/contracts";',
    "values from @<product>/contracts/rules",
  ],
  "contracts/src/rules.ts": ['export { limits } from "./lists/schemas.ts";', "keeps Zod out"],
  "contracts/src/lists/values.pure.ts": ['import { z } from "zod";', "keeps Zod out"],
  "client/server-value.ts": ['import "@example/server";', "only types from the server package"],
  "client/server-dynamic.ts": [
    'export const server = () => import("@example/server");',
    "only types from the server package",
  ],
  "client/server-test.spec.ts": ['import "@example/server";', "only types from the server package"],
  "client/server-testing.ts": [
    'import "@example/server/testing";',
    "server/testing and server/sandbox entries are for specs",
  ],
  "client/src/features/account/server-value.ts": [
    'import { createTestApp } from "../../../../../server/testing.ts";',
    "only types from the server package",
  ],
  "server/src/features/accounts/codes.ts": [
    'import { authenticatorCode } from "@quintal/auth/testing";',
    "is for specs, the testing files they share and the sandboxes",
  ],
  "jobs/rpc.ts": ['export * from "hono/client";', "apps/*/client"],
  "web/routes/transport.ts": ['import "hono";', "@<product>/client"],
  "web/routes/design.ts": ['export const ui = import("@ui-sdk/react/button");', "src/ui"],
  "site/src/features/board.ts": ['import { definePrimitive } from "@ui-sdk/core";', "src/ui"],
  "web/src/features/inspector.tsx": ['import { motion } from "motion/react";', "src/ui"],
  "web/routes/effects.ts": ['export { useEffect as sync } from "react";', "useSyncExternalStore"],
  "mobile/routes/memo.ts": [
    'import { useCallback } from "react"; export const memo = useCallback;',
    "React Compiler",
  ],
  "mobile/src/features/focus.ts": [
    'import { useFocusEffect } from "expo-router"; export const focus = useFocusEffect;',
    "useIsFocused",
  ],
  "web/src/features/namespace.ts": [
    'import * as Hooks from "react"; export const effect = Hooks.useEffect;',
    "named React imports",
  ],
  "web/src/features/react-barrel.ts": ['export * from "react";', "named React imports"],
  "mobile/src/features/react-loader.cjs": [
    'module.exports = require("react").useEffect;',
    "named React imports",
  ],
  "web/src/features/electron.ts": ['import { ipcRenderer } from "electron";', "@quintal/desktop"],
  "desktop/src/updates.ts": [
    'import electronUpdater from "electron-updater";',
    "Only packages/desktop/src/main/desktop-app.ts imports electron-updater",
  ],
  "desktop/src/renderer.ts": ['export { App } from "@example/web/app";', "renderer"],
  "desktop/src/renderer-relative.ts": [
    'export const load = () => import("../../web/src/app.tsx");',
    "renderer",
  ],
  "web/src/host.ts": ['import "@example/desktop/main";', "desktop process"],
  "web/src/host-relative.cjs": [
    'module.exports = require("../../desktop/src/api.mjs");',
    "desktop process",
  ],
  "web/src/features/sign-in/screen.tsx": [
    'import { createAuth } from "@quintal/auth/server";',
    "server entry run only in apps/*/server",
  ],
  "mobile/src/features/sign-in/screen.tsx": [
    'import type { Auth } from "@quintal/auth/server";',
    "server entry run only in apps/*/server",
  ],
  "client/src/start.ts": [
    'import { serverApp } from "@quintal/server";',
    "server entry run only in apps/*/server",
  ],
  "daemon/src/features/accounts/sign-in.ts": [
    'import { createAuth } from "@quintal/auth/server";',
    "A daemon runs on a person's own computer",
  ],
  "daemon/src/features/topics/topics.ts": [
    'import { createRoute } from "@hono/zod-openapi";',
    "Only a daemon's app.ts",
  ],
  "web/src/features/sign-in/phone-screen.tsx": [
    'import { SignInScreen } from "@quintal/auth/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "mobile/src/features/sign-in/web-screen.tsx": [
    'import { SignInScreen } from "@quintal/auth/web";',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "mobile/src/features/lists/empty.tsx": [
    'import { Button } from "@quintal/ui/mobile";',
    "re-exports the shared parts from @quintal/ui/mobile",
  ],
  "web/src/features/lists/rename.ts": [
    'import { useMutation } from "@tanstack/react-query";',
    "A screen doesn't make its own change",
  ],
  "mobile/src/features/lists/rename.ts": [
    'import { useChange } from "@quintal/api/client";',
    "A screen doesn't make its own change",
  ],
  "client/src/features/lists/rename.ts": [
    'import { mutationOptions } from "@tanstack/react-query";',
    "Write a change with changeOptions",
  ],
  "client/src/keys.ts": [
    'export { listsKey } from "./features/lists/keys.ts";',
    "are what every feature starts from",
  ],
} satisfies Record<string, [string, string]>;

const rejectedImports = lint.apps(
  Object.fromEntries(Object.entries(rejected).map(([path, [source]]) => [path, source])),
);

test("the import boundary table rejects each forbidden import", () => {
  const result = rejectedImports();
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  expect(diagnostics).toHaveLength(Object.keys(rejected).length);
  for (const [path, [, message]] of Object.entries(rejected)) {
    expect(diagnostics.find((line) => line.includes(`${path}:`))).toContain(message);
  }
});

const rejectedInPackages = {
  "src/server/auth.ts": [
    'import "drizzle-orm/d1";',
    "In a shared package they live under src/server",
  ],
  "src/server/store.ts": ['import "@hono/zod-openapi";', "src/server/routes/<endpoint>.ts"],
  "src/server/routes/nested/sign-in.ts": ['import "hono";', "src/server/routes/<endpoint>.ts"],
  "src/server/domain.ts": ['import "zod";', "other domain.ts files and .pure.ts helpers"],
  "src/server/rules.pure.ts": [
    'import "./store.ts";',
    "other domain.ts files and .pure.ts helpers",
  ],
  "src/contracts/session.ts": [
    'export { user } from "../server/tables.ts";',
    "can't reach server code",
  ],
  "src/client/adapters/http.ts": [
    'import { createAuth } from "../../server/auth.ts";',
    "can't reach server code",
  ],
  "src/mobile/sign-in.tsx": [
    'import { createAuth } from "../server/auth.ts";',
    "can't reach server code",
  ],
  "src/client/screens.ts": [
    'export { SignInScreen } from "@quintal/auth/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "src/mobile/sheet-motion.tsx": [
    'export { useSharedValue } from "react-native-reanimated";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "src/mobile/sheet.tsx": [
    'import "@ui-sdk/react/dialog";',
    "Use the phone parts from @quintal/ui/mobile",
  ],
  "src/mobile/dictation.ts": [
    'export { createWebSpeech } from "@quintal/integrations/speech/web";',
    "only web apps (apps/*/web",
  ],
  "src/web/sign-in.tsx": [
    'import { wordsFor } from "../mobile/wording.ts";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/web/field.tsx": [
    'import { View } from "react-native";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/mobile/web-screen.tsx": [
    'export { SignInScreen } from "../web/sign-in.tsx";',
    "never import the package's src/web",
  ],
  "src/client/web-wording.ts": [
    'export type { WebAccountScreenKey } from "../web/wording.ts";',
    "never import the package's src/web",
  ],
  "src/error-reporting/reports.ts": [
    'import { Platform } from "react-native"; export const os = Platform.OS;',
    "imports only zod and its own files",
  ],
  "src/error-reporting/local.ts": [
    'export { errorContextSchema } from "../mobile/error-reporting.ts";',
    "imports only zod and its own files",
  ],
} satisfies Record<string, [string, string]>;

const acceptedInPackages = {
  "src/server/tables.ts": 'import "drizzle-orm/sqlite-core";',
  "src/server/store.ts": 'import "drizzle-orm/d1";',
  "src/server/routes/sign-in.ts": 'import "@hono/zod-openapi";',
  "src/server/domain.ts": 'import "./rules.pure.ts";',
  "src/server/auth.ts": 'import "../contracts/schemas.ts";',
  "src/contracts/schemas.ts": 'import "zod";',
  "src/contracts/refused.pure.ts": 'import "@quintal/api/contracts/rules";',
  "src/client/adapters/http.ts": 'import "../../contracts/schemas.ts";',
  "src/client/index.ts": 'import "@quintal/auth/contracts";',
  "src/mobile/sign-in.tsx": 'import "../contracts/schemas.ts";',
  "src/mobile/account.tsx": 'export { Button } from "@quintal/ui/mobile";',
  "src/web/sign-in.tsx": 'export { Button } from "@quintal/ui/web";',
  "src/error-reporting/reports.ts": 'export { z } from "zod";',
  "src/error-reporting/local.spec.ts": 'export { test } from "vitest";',
};

const rejectedInSharedPackage = lint.packages(
  Object.fromEntries(Object.entries(rejectedInPackages).map(([path, [source]]) => [path, source])),
);
const acceptedInSharedPackage = lint.packages(acceptedInPackages);

test("a shared package's server code follows the product server's import rules", () => {
  const result = rejectedInSharedPackage();
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  expect(diagnostics, result.stdout).toHaveLength(Object.keys(rejectedInPackages).length);
  for (const [path, [, message]] of Object.entries(rejectedInPackages)) {
    expect(diagnostics.find((line) => line.includes(`${path}:`))).toContain(message);
  }
  const permitted = acceptedInSharedPackage();
  expect(permitted.stdout).toBe("");
});

test("workspace imports stay within the product, keep shared packages product-free and use public package exports", () => {
  const root = mkdtempSync(join(tmpdir(), "quintal-import-boundaries-"));
  try {
    cpSync(import.meta.dirname, join(root, "tooling/lint"), { recursive: true });
    const files = {
      "apps/one/web/package.json": { name: "@one/web" },
      "apps/one/client/package.json": {
        name: "@one/client",
        exports: { ".": "./src/index.ts", "./testing": "./src/testing.ts" },
      },
      "apps/two/contracts/package.json": { name: "@team/contracts", exports: "./src/index.ts" },
      "packages/common/package.json": {
        name: "@quintal/common",
        exports: { ".": "./src/index.ts", "./src/public/*": "./src/public/*.ts" },
      },
      "apps/one/web/src/internal.ts": "export {};",
      "apps/one/client/src/index.ts": "export {};",
      "apps/one/client/src/testing.ts": "export {};",
      "apps/two/contracts/index.ts": "export {};",
      "apps/two/contracts/src/index.ts": "export {};",
      "packages/common/src/index.ts": "export {};",
      "packages/common/src/public/entry.ts": "export {};",
      "apps/one/web/src/accepted.ts": [
        'import "./internal.ts";',
        'import "@one/client";',
        'import "@one/client/testing";',
        'import "@quintal/common";',
        'import "@quintal/common/src/public/entry";',
        'import "@team/vendor/src/public";',
        'import "node:fs";',
        'export const load = (require: (id: string) => string) => require("@team/contracts");',
      ].join("\n"),
      "apps/one/web/src/by-name.ts": 'import "@team/contracts";',
      "apps/one/web/src/relative.ts": 'export * from "../../../two/contracts/index.ts";',
      "apps/one/web/src/alias.ts": 'export const load = () => import("other-contracts");',
      "apps/one/web/src/linked.ts": 'import "../node_modules/other-contracts/index.ts";',
      "apps/one/web/src/require.cjs": 'module.exports = require("@team/contracts");',
      "apps/one/web/src/import-type.ts":
        'export type Contract = import("@team/contracts").Contract;',
      "apps/one/web/src/package-src.ts": 'import "@one/client/src/index.ts";',
      "apps/one/web/src/sibling-src.ts": 'import "../../client/src/index.ts";',
      "apps/one/web/src/shared-src.ts": 'import "../../../../packages/common/src/index.ts";',
      "apps/one/web/src/shared-subpath.ts": 'import "@quintal/common/src/index.ts";',
      "apps/one/web/src/shared-link.ts": 'import "../node_modules/common/src/public/entry.ts";',
      "packages/common/src/accepted.ts": ['import "./index.ts";', 'import "node:fs";'].join("\n"),
      "packages/common/src/uses-product.ts": 'import "@one/client";',
      "packages/common/src/uses-product-path.ts": 'import "../../../apps/one/client/src/index.ts";',
      "packages/common/src/uses-product-type.ts":
        'export type Contract = import("@team/contracts").Contract;',
      ".oxlintrc.json": {
        jsPlugins: ["./tooling/lint/import-boundaries.ts"],
        rules: { "import-boundaries/imports": "error" },
      },
    };
    for (const [path, content] of Object.entries(files)) {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
    }
    const modules = join(root, "apps/one/web/node_modules");
    mkdirSync(modules);
    symlinkSync(join(root, "apps/two/contracts"), join(modules, "other-contracts"), "junction");
    symlinkSync(join(root, "packages/common"), join(modules, "common"), "junction");

    const oxlint = fileURLToPath(
      new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")),
    );
    const result = spawnSync(
      process.execPath,
      [
        oxlint,
        "--format",
        "unix",
        ...Object.keys(files).filter((file) => /\.(ts|cjs)$/.test(file)),
      ],
      { cwd: root, encoding: "utf8" },
    );
    if (result.error) throw result.error;
    expect(result.stderr).toBe("");
    expect(result.status, result.stdout).toBe(1);
    const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
    expect(diagnostics, result.stdout).toHaveLength(14);
    for (const path of [
      "by-name.ts",
      "relative.ts",
      "alias.ts",
      "linked.ts",
      "require.cjs",
      "import-type.ts",
    ]) {
      expect(diagnostics.find((line) => line.includes(`${path}:`))).toContain(
        "belongs to another product",
      );
    }
    for (const path of [
      "package-src",
      "sibling-src",
      "shared-src",
      "shared-subpath",
      "shared-link",
    ]) {
      expect(diagnostics.find((line) => line.includes(`${path}.ts:`))).toContain("public exports");
    }
    for (const path of ["uses-product", "uses-product-path", "uses-product-type"]) {
      expect(diagnostics.find((line) => line.includes(`/${path}.ts:`))).toContain(
        "packages/ holds code any product can use",
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

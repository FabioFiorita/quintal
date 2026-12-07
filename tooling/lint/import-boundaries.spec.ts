import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const rejected = {
  "mobile/src/features/analytics.ts": [
    'import "@example/analytics/adapter";',
    "src/integrations/analytics",
  ],
  "mobile/src/features/design.ts": ['import "@expo/ui";', "src/ui"],
  "mobile/src/features/theme.ts": ['import "uniwind";', "src/ui"],
  "mobile/src/features/list/drag.tsx": ['import "react-native-reorderable-list";', "src/ui"],
  "mobile/src/features/history/charts.tsx": ['import "react-native-svg";', "src/ui"],
  "mobile/src/features/refill/date.tsx": [
    'import "@react-native-community/datetimepicker";',
    "src/ui",
  ],
  "mobile/src/features/styles.ts": ['export { StyleSheet } from "react-native";', "src/ui"],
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
  "mobile/src/ui/fade.tsx": [
    'import { Animated } from "react-native";',
    "ignore reduced motion",
  ],
  "mobile/src/features/list/row.tsx": [
    'import { LayoutAnimation as Layout } from "react-native";',
    "ignore reduced motion",
  ],
  "mobile/src/ui/form.tsx": [
    'import { KeyboardAvoidingView as Avoiding } from "react-native";',
    "animates after the keyboard",
  ],
  "mobile/src/ui/button.tsx": [
    'export { Button } from "@quintal/ui/shadcn/button";',
    "Use the phone parts from @quintal/ui/mobile",
  ],
  "web/src/features/posthog.ts": [
    'import "posthog-js/no-external";',
    "packages/integrations/src/web/posthog.ts",
  ],
  "site/src/integrations/startup.ts": [
    'import "posthog-js/no-external";',
    "@quintal/integrations/web/posthog",
  ],
  "web/src/integrations/analytics/posthog.ts": [
    'import "posthog-js/no-external";',
    "packages/integrations/src/web/posthog.ts",
  ],
  "site/src/integrations/error-reporting/posthog.ts": [
    'import "posthog-js/no-external";',
    "packages/integrations/src/web/posthog.ts",
  ],
  "mobile/src/features/posthog.ts": [
    'import "posthog-react-native";',
    "packages/integrations/src/mobile/posthog.ts",
  ],
  "mobile/src/integrations/startup.ts": [
    'import "posthog-react-native";',
    "@quintal/integrations/mobile/posthog",
  ],
  "mobile/src/integrations/analytics/posthog.ts": [
    'import "posthog-react-native";',
    "packages/integrations/src/mobile/posthog.ts",
  ],
  "mobile/src/integrations/error-reporting/posthog.ts": [
    'import "posthog-react-native";',
    "packages/integrations/src/mobile/posthog.ts",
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
  "server/src/features/smart-add/routes/smart-add.ts": [
    'import { chat } from "@tanstack/ai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/smart-add/vendor.ts": [
    'import "@tanstack/ai-openai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/medicines/gemini.ts": [
    'import { createGeminiChat } from "@tanstack/ai-gemini";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/medicines/draft.ts": [
    'import type { AnyTextAdapter } from "@tanstack/ai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/smart-add/model.ts": [
    'import "@tanstack/ai/testing";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "client/src/features/smart-add/vendor.ts": [
    'import OpenAI from "openai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "server/src/features/lists/describe.ts": [
    'import "@anthropic-ai/sdk";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "mobile/src/features/medicines/read-box.ts": [
    'import "@google/genai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "web/src/features/smart-add/screen.tsx": [
    'import "@ai-sdk/openai";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "mobile/src/features/quick-add/dictation.ts": [
    'import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";',
    "packages/integrations/src/speech/mobile.ts",
  ],
  "mobile/src/integrations/speech/expo.ts": [
    'import "expo-speech-recognition";',
    "packages/integrations/src/speech/mobile.ts",
  ],
  "web/src/integrations/speech.ts": [
    'export { createExpoSpeech } from "@quintal/integrations/speech/mobile";',
    "only phone apps (apps/*/mobile) import it",
  ],
  "server/src/features/medicines/dictation.ts": [
    'export const load = () => import("@quintal/integrations/speech/mobile");',
    "only phone apps (apps/*/mobile) import it",
  ],
  "mobile/src/integrations/speech.ts": [
    'export { createWebSpeech } from "@quintal/integrations/speech/web";',
    "only web apps (apps/*/web",
  ],
  "client/src/features/dictation.ts": [
    'import "@quintal/integrations/speech/web";',
    "only web apps (apps/*/web",
  ],
  "mobile/src/features/sign-in/apple.tsx": [
    'import { signInAsync } from "expo-apple-authentication";',
    "packages/auth/src/native-sign-in/mobile.ts",
  ],
  "mobile/src/integrations/sign-in/google.ts": [
    'import { GoogleSignin } from "@react-native-google-signin/google-signin";',
    "packages/auth/src/native-sign-in/mobile.ts",
  ],
  "web/src/integrations/sign-in.ts": [
    'export { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";',
    "only phone apps (apps/*/mobile) import it",
  ],
  "client/src/features/account/native.ts": [
    'export const load = () => import("@quintal/auth/native-sign-in/mobile");',
    "only phone apps (apps/*/mobile) import it",
  ],
  "mobile/src/features/lists/rate.ts": [
    'import { requestReview } from "expo-store-review";',
    "packages/integrations/src/review/mobile.ts",
  ],
  "mobile/src/integrations/review/expo.ts": [
    'import "expo-store-review";',
    "packages/integrations/src/review/mobile.ts",
  ],
  "web/src/integrations/review.ts": [
    'export { createExpoStoreReview } from "@quintal/integrations/review/mobile";',
    "only phone apps (apps/*/mobile) import it",
  ],
  "client/src/features/review.ts": [
    'export const load = () => import("@quintal/integrations/review/mobile");',
    "only phone apps (apps/*/mobile) import it",
  ],
  "mobile/src/ui/window.ts": [
    'import { setBackgroundColorAsync } from "expo-system-ui";',
    "packages/ui/src/ui/hooks/use-window-background.ts",
  ],
  "mobile/src/features/list/rows.tsx": ['import "expo-haptics";', "haptics/expo.ts"],
  "mobile/src/integrations/haptics/local.ts": ['import "expo-haptics";', "haptics/expo.ts"],
  "mobile/src/features/ai-add/screen.tsx": [
    'import "expo-image-picker";',
    "src/integrations/photo-picker/expo.ts",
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
  "mobile/src/integrations/notifications/local.ts": [
    'import "expo-task-manager";',
    "src/integrations/notifications/expo.ts",
  ],
  "mobile/src/integrations/share/local.ts": ['import "expo-file-system";', "share/expo.ts"],
  "mobile/src/features/lists/screen.tsx": [
    'import "expo-network";',
    "packages/api/src/mobile/offline.ts",
  ],
  "mobile/src/app/_layout.tsx": [
    'import "@react-native-async-storage/async-storage";',
    "@quintal/api/mobile",
  ],
  "mobile/src/offline.ts": ['import "expo-network";', "packages/api/src/mobile/offline.ts"],
  "mobile/src/integrations/purchases/local.ts": [
    'import "react-native-purchases";',
    "purchases/revenuecat.ts",
  ],
  "web/src/i18n.ts": ['import "react-i18next";', "product's i18n package"],
  "web/src/ui/contract.ts": ['import "@example/contracts";', "Keep src/ui generic"],
  "web/src/ui/client.ts": ['import "@example/client/local";', "Keep src/ui generic"],
  "web/src/ui/feature.ts": ['import "../features/greetings";', "Keep src/ui generic"],
  "server/drizzle/routes.ts": ['import "drizzle-orm/d1";', "tables.ts and store.ts"],
  "server/drizzle/app.ts": ['import "@example/DRIZZLE-ORM";', "tables.ts and store.ts"],
  "server/hono/nested-store.ts": ['import "@example/hono";', "src/features/<feature>/routes/"],
  "server/hono/store.ts": ['import "hono/http-exception";', "Only route files, app.ts"],
  "server/src/features/waitlist/routes.ts": ['import "hono";', "routes/<endpoint>.ts"],
  "server/src/features/waitlist/routes/nested/join.ts": ['import "hono";', "routes/join.ts"],
  "server/src/features/waitlist/routes/join.ts": ['import "hono/client";', "apps/*/client"],
  "server/impure/domain.ts": [
    'export type { Input } from "zod";',
    "Use a route file in routes/ for contracts",
  ],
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
  "client/src/features/doses/resolved.ts": [
    'import { doseTiming } from "@example/server/domain";',
    "Only a client's local adapter",
  ],
  "client/src/features/doses/day.ts": [
    'export const load = () => import("@example/server/domain");',
    "Only a client's local adapter",
  ],
  "client/src/features/medicines/adapters/local-store.ts": [
    'export { readToday } from "@example/server/domain";',
    "Only a client's local adapter",
  ],
  "client/src/features/medicines/adapters/local.ts": [
    'import { createApp } from "@example/server";',
    "only types from the server package",
  ],
  "client/src/features/doses/adapters/local.ts": [
    'import "@example/server/testing";',
    "server/testing entry is for specs",
  ],
  "client/src/features/doses/relative.ts": [
    'import { readToday } from "../../../../server/domain.ts";',
    "only types from the server package",
  ],
  "client/src/features/account/adapters/local.ts": [
    'import { createTestApp } from "../../../../../server/testing.ts";',
    "only types from the server package",
  ],
  "server/domain.ts": [
    'export { medicineStore } from "./src/features/medicines/store.ts";',
    "other domain.ts files and .pure.ts helpers",
  ],
  "server/src/features/accounts/codes.ts": [
    'import { authenticatorCode } from "@quintal/auth/testing";',
    "is for specs and testing.ts files",
  ],
  "client/src/features/account/adapters/codes.ts": [
    'export { authenticatorCode } from "@quintal/auth/testing";',
    "is for specs and testing.ts files",
  ],
  "client/src/features/offline/storage.ts": [
    'export { memoryOfflineStorage } from "@quintal/api/client/testing";',
    "is for specs and testing.ts files",
  ],
  "jobs/rpc.ts": ['export * from "hono/client";', "apps/*/client"],
  "web/routes/transport.ts": ['import "hono";', "@<product>/client"],
  "mobile/routes/transport.ts": ['import "@hono/zod-openapi";', "@<product>/client"],
  "web/routes/design.ts": ['export const ui = import("@ui-sdk/react/button");', "src/ui"],
  "site/src/features/kanban.tsx": [
    'import { createParts } from "@ui-sdk/react/primitive";',
    "src/ui",
  ],
  "site/src/features/board.ts": ['import { definePrimitive } from "@ui-sdk/core";', "src/ui"],
  "site/src/features/merge.ts": ['import { cn } from "cn";', "src/ui"],
  "web/src/features/inspector.tsx": ['import { motion } from "motion/react";', "src/ui"],
  "site/src/ui/feature.ts": ['import "../features/plans";', "Keep src/ui generic"],
  "web/routes/effects.ts": ['export { useEffect as sync } from "react";', "useSyncExternalStore"],
  "mobile/routes/memo.ts": [
    'import { useCallback } from "react"; export const memo = useCallback;',
    "React Compiler",
  ],
  "web/src/features/layout.ts": [
    'export { useLayoutEffect } from "react";',
    "useSyncExternalStore",
  ],
  "client/src/react.ts": ['export { useMemo } from "react";', "React Compiler"],
  "web/src/features/namespace.ts": [
    'import * as Hooks from "react"; export const effect = Hooks.useEffect;',
    "named React imports",
  ],
  "mobile/src/features/default.ts": [
    'import React from "react"; export const memo = React.useMemo;',
    "named React imports",
  ],
  "web/src/features/react-barrel.ts": ['export * from "react";', "named React imports"],
  "web/src/features/react-loader.ts": [
    'export const load = () => import("react");',
    "named React imports",
  ],
  "mobile/src/features/react-loader.cjs": [
    'module.exports = require("react").useEffect;',
    "named React imports",
  ],
  "web/src/features/react-commonjs.cts": [
    'import React = require("react"); export const effect = React.useEffect;',
    "named React imports",
  ],
  "web/src/features/react-default-export.ts": [
    'export { default as React } from "react";',
    "named React imports",
  ],
  "web/src/features/electron.ts": ['import { ipcRenderer } from "electron";', "preload"],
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
  "desktop/src/testing-import.ts": ['import "@example/web/platform/testing";', "renderer"],
  "web/src/features/sign-in/screen.tsx": [
    'import { createAuth } from "@quintal/auth/server";',
    "server entry runs only in apps/*/server",
  ],
  "mobile/src/features/sign-in/screen.tsx": [
    'import type { Auth } from "@quintal/auth/server";',
    "server entry runs only in apps/*/server",
  ],
  "client/src/features/account/auth.ts": [
    'export type { AuthOptions } from "@quintal/auth/server";',
    "server entry runs only in apps/*/server",
  ],
  "desktop/src/auth.ts": [
    'export const load = () => import("@quintal/auth/server");',
    "server entry runs only in apps/*/server",
  ],
  "contracts/src/accounts.ts": [
    'export * from "@quintal/auth/server";',
    "server entry runs only in apps/*/server",
  ],
  "web/src/features/sign-in/phone-screen.tsx": [
    'import { SignInScreen } from "@quintal/auth/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "client/src/features/account/screens.ts": [
    'export type { AccountScreenProduct } from "@quintal/auth/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "desktop/src/sign-in.ts": [
    'export const load = () => import("@quintal/auth/mobile");',
    "only phone apps (apps/*/mobile)",
  ],
  "server/src/features/accounts/screens.ts": [
    'import "@quintal/ui/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "mobile/src/features/sign-in/web-screen.tsx": [
    'import { SignInScreen } from "@quintal/auth/web";',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "server/src/features/accounts/fields.ts": [
    'import "@quintal/ui/web";',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "client/src/features/account/web-screens.ts": [
    'export type { WebAccountScreenProduct } from "@quintal/auth/web";',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "desktop/src/sign-in.tsx": [
    'export const load = () => import("@quintal/auth/web");',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "mobile/src/features/lists/empty.tsx": [
    'import { Button } from "@quintal/ui/mobile";',
    "re-exports the shared parts from @quintal/ui/mobile",
  ],
} satisfies Record<string, [string, string]>;

const accepted = {
  "web/src/integrations/analytics/adapter.ts": 'import "@example/analytics/adapter";',
  "mobile/src/ui/field.ts": 'export { StyleSheet } from "react-native";',
  "mobile/src/ui/button.ts": 'import "@expo/ui";',
  "mobile/metro.config.cjs": 'require("uniwind/metro");',
  "mobile/src/ui/drag.tsx": 'import "react-native-reorderable-list";',
  "mobile/src/ui/charts.tsx": 'import "react-native-svg";',
  "mobile/src/ui/date-time-fields.tsx": 'import "@react-native-community/datetimepicker";',
  "web/src/integrations/purchases/revenuecat.ts": 'import "@revenuecat/purchases-js";',
  "mobile/src/integrations/haptics/expo.ts": 'import "expo-haptics";',
  "mobile/src/integrations/photo-picker/expo.ts": 'import "expo-image-picker";',
  "mobile/src/integrations/share/expo.ts": 'import "expo-sharing";',
  "mobile/src/integrations/notifications/expo.ts":
    'import "expo-notifications"; import "expo-task-manager";',
  "mobile/src/integrations/files/expo.ts": 'import "expo-file-system"; import "expo-image-picker";',
  "mobile/src/integrations/speech.ts":
    'export { createExpoSpeech } from "@quintal/integrations/speech/mobile";',
  "web/src/integrations/speech.ts":
    'export { createWebSpeech } from "@quintal/integrations/speech/web";',
  "mobile/src/features/quick-add/dictation.ts":
    'export type { SpeechRecognition } from "@quintal/integrations/speech";',
  "client/src/features/dictation.ts":
    'export type { SpeechErrorCode } from "@quintal/integrations/speech";',
  "mobile/src/integrations/review.ts":
    'export { createExpoStoreReview } from "@quintal/integrations/review/mobile";',
  "mobile/src/features/lists/review.ts":
    'export { createReviewPrompt } from "@quintal/integrations/review";',
  "mobile/src/integrations/startup.ts": 'import "@react-native-async-storage/async-storage";',
  "web/src/features/lists/query.ts": 'import "@tanstack/react-query";',
  "web/src/routes/index.tsx": 'import "@tanstack/react-router";',
  "i18n/src/index.ts": 'import "i18next";',
  "server/db/tables.ts": 'import "drizzle-orm/sqlite-core";',
  "server/db/store.ts": 'import "drizzle-orm/d1";',
  "server/src/features/waitlist/routes/join.ts": 'import "hono/http-exception";',
  "server/src/app.ts": 'import "@hono/zod-openapi";',
  "server/src/worker.ts": 'import "hono";',
  "server/pure/domain.ts": 'import "./parser.pure.ts";',
  "server/pure/parser.pure.ts": 'import "../domain.ts";',
  "client/server-type.ts": 'import type { App } from "@example/server"; export type Probe = App;',
  "client/server-inline.ts": 'import { type App } from "@example/server"; export type Probe = App;',
  "client/server-reexport.ts": 'export type { App } from "@example/server";',
  "client/server-reexport-inline.ts": 'export { type App } from "@example/server";',
  "client/testing.spec.ts": 'import "@example/server/testing";',
  "client/src/features/medicines/adapters/local.ts":
    'import { readToday } from "@example/server/domain"; export const read = readToday;',
  "client/src/features/doses/resolved.ts":
    'import type { DoseRecord } from "@example/server/domain"; export type Probe = DoseRecord;',
  "server/domain.ts": 'export { readToday } from "./src/features/doses/domain.ts";',
  "server/src/features/accounts/two-step.spec.ts":
    'export { authenticatorCode } from "@quintal/auth/testing";',
  "server/testing.ts": 'export { authenticatorCode } from "@quintal/auth/testing";',
  "client/src/features/offline/testing.ts":
    'export { memoryOfflineStorage } from "@quintal/api/client/testing";',
  "client/rpc.ts": 'import "hono/client";',
  "web/routes/client.ts": 'import "@example/client";',
  "mobile/routes/client.ts": 'import "@example/client";',
  "web/src/ui/button.ts": 'import "@ui-sdk/react/button";',
  "web/src/ui/motion.ts": 'export { motion } from "motion/react";',
  "site/src/ui/board.ts": 'export { definePrimitive } from "@ui-sdk/core";',
  "web/src/ui/hooks/layout.ts": 'export { useEffect } from "react";',
  "mobile/src/ui/hooks/layout.ts": 'export { useMemo } from "react";',
  "mobile/src/react.ts": 'export { useSyncExternalStore } from "react";',
  "web/src/react-type.ts":
    'import type * as React from "react"; export type Child = React.ReactNode;',
  "desktop/src/main.mjs": 'export { app } from "electron";',
  "desktop/src/preload.cjs": 'module.exports = require("electron").contextBridge;',
  "desktop/src/contracts.ts": 'export { greetingSchema } from "@example/contracts";',
  "desktop/testing/platform.spec.ts":
    'export { testPlatformExport } from "@example/web/platform/testing";',
  "web/src/user-loader.ts":
    'export const load = (require: (id: string) => string) => require("electron");',
  "web/src/features/sign-in/fields.ts": 'export { emailSchema } from "@quintal/auth/contracts";',
  "mobile/src/features/sign-in/fields.ts":
    'export { passwordLength } from "@quintal/auth/contracts";',
  "client/src/features/account/schemas.ts":
    'export { credentialsSchema } from "@quintal/auth/contracts";',
  "desktop/src/headers.ts": 'export { tokenSessionHeader } from "@quintal/auth/contracts";',
  "contracts/src/errors.ts": 'export { accountErrorCodes } from "@quintal/auth/contracts";',
  "server/src/worker-auth.ts": 'export { createAuth } from "@quintal/auth/server";',
  "mobile/src/features/sign-in/screen.tsx": 'export { SignInScreen } from "@quintal/auth/mobile";',
  "mobile/src/ui/index.ts": 'export { Button } from "@quintal/ui/mobile";',
  "web/src/features/sign-in/screen.tsx": 'export { SignInScreen } from "@quintal/auth/web";',
  "web/src/features/account/display-name.tsx": 'export { TextField } from "@quintal/ui/web";',
  "site/src/features/sign-in.tsx": 'export type { AccountPages } from "@quintal/auth/web";',
};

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

const acceptedImports = lint.apps(accepted);

test("each import boundary allows its permitted forms", () => {
  const result = acceptedImports();
  expect(result.stdout).toBe("");
});

test("the shared phone network module may import AsyncStorage and expo-network", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [oxlint, "--format", "unix", "packages/api/src/mobile/offline.ts"],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("the shared window background hook may import expo-system-ui", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [oxlint, "--format", "unix", "packages/ui/src/ui/hooks/use-window-background.ts"],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared motion module may import Reanimated", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [oxlint, "--format", "unix", "packages/ui/src/mobile/motion.tsx"],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared keyboard module may import react-native-keyboard-controller", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [oxlint, "--format", "unix", "packages/ui/src/mobile/keyboard-screen.tsx"],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared phone speech module and its spec may import expo-speech-recognition", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/integrations/src/speech/mobile.ts",
      "packages/integrations/src/speech/mobile.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared native sign-in module and its spec may import the Apple and Google sign-in SDKs", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/auth/src/native-sign-in/mobile.ts",
      "packages/auth/src/native-sign-in/mobile.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test.each([
  "apps/tastik/mobile/src/integrations/startup.ts",
  "apps/capshug/mobile/src/integrations/startup.ts",
])("%s may import the shared native sign-in module", (file) => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(process.execPath, [oxlint, "--format", "unix", file], {
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared phone store review module and its spec may import expo-store-review", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/integrations/src/review/mobile.ts",
      "packages/integrations/src/review/mobile.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared browser PostHog module and its spec may import PostHog's browser SDK", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/integrations/src/web/posthog.ts",
      "packages/integrations/src/web/posthog.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared phone RevenueCat module and its spec may import RevenueCat's phone SDK", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/subscriptions/src/mobile/purchases/revenuecat.ts",
      "packages/subscriptions/src/mobile/purchases/revenuecat.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("only the shared TanStack AI module and its spec may import TanStack AI", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [
      oxlint,
      "--format",
      "unix",
      "packages/ai/src/server/tanstack.ts",
      "packages/ai/src/server/tanstack.spec.ts",
    ],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

test("the shared phone PostHog module may import the PostHog React Native SDK", () => {
  const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));
  const result = spawnSync(
    process.execPath,
    [oxlint, "--format", "unix", "packages/integrations/src/mobile/posthog.ts"],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), encoding: "utf8" },
  );
  if (result.error) throw result.error;
  expect(result.status, result.stdout).toBe(0);
});

const rejectedInPackages = {
  "src/server/auth.ts": [
    'import "drizzle-orm/d1";',
    "In a shared package they live under src/server",
  ],
  "src/contracts/tables.ts": ['import "drizzle-orm/sqlite-core";', "tables.ts and store.ts"],
  "src/server/store.ts": ['import "@hono/zod-openapi";', "src/server/routes/<endpoint>.ts"],
  "src/server/routes/nested/sign-in.ts": ['import "hono";', "src/server/routes/<endpoint>.ts"],
  "src/contracts/headers.ts": ['import "hono/cookie";', "Only route files"],
  "src/server/domain.ts": ['import "zod";', "other domain.ts files and .pure.ts helpers"],
  "src/server/rules.pure.ts": [
    'import "./store.ts";',
    "other domain.ts files and .pure.ts helpers",
  ],
  "src/contracts/session.ts": [
    'export { user } from "../server/tables.ts";',
    "can't reach server code",
  ],
  "src/contracts/auth.ts": ['import "@quintal/auth/server";', "can't reach server code"],
  "src/client/adapters/http.ts": [
    'import { createAuth } from "../../server/auth.ts";',
    "can't reach server code",
  ],
  "src/client/session.ts": ['export * from "@quintal/auth/server";', "can't reach server code"],
  "src/mobile/sign-in.tsx": [
    'import { createAuth } from "../server/auth.ts";',
    "can't reach server code",
  ],
  "src/mobile/account.tsx": [
    'import type { Auth } from "@quintal/auth/server";',
    "can't reach server code",
  ],
  "src/client/screens.ts": [
    'export { SignInScreen } from "@quintal/auth/mobile";',
    "only phone apps (apps/*/mobile)",
  ],
  "src/mobile/posthog.ts": [
    'import "posthog-react-native";',
    "packages/integrations/src/mobile/posthog.ts",
  ],
  "src/mobile/offline.ts": ['import "expo-network";', "packages/api/src/mobile/offline.ts"],
  "src/mobile/app-root.tsx": [
    'import { KeyboardProvider } from "react-native-keyboard-controller";',
    "packages/ui/src/mobile/keyboard-screen.tsx",
  ],
  "src/mobile/sheet-motion.tsx": [
    'export { useSharedValue } from "react-native-reanimated";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "src/mobile/keyboard-screen.tsx": [
    'import type { SharedValue } from "react-native-reanimated";',
    "packages/ui/src/mobile/motion.tsx",
  ],
  "src/mobile/sheet.tsx": [
    'import "@ui-sdk/react/dialog";',
    "Use the phone parts from @quintal/ui/mobile",
  ],
  "src/mobile/portal.tsx": ['import "react-dom";', "Use the phone parts from @quintal/ui/mobile"],
  "src/speech/web.ts": [
    'import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";',
    "packages/integrations/src/speech/mobile.ts",
  ],
  "src/native-sign-in/local.ts": [
    'import { signInAsync } from "expo-apple-authentication";',
    "packages/auth/src/native-sign-in/mobile.ts",
  ],
  "src/review/local.ts": [
    'import { requestReview } from "expo-store-review";',
    "packages/integrations/src/review/mobile.ts",
  ],
  "src/mobile/dictation.ts": [
    'export { createWebSpeech } from "@quintal/integrations/speech/web";',
    "only web apps (apps/*/web",
  ],
  "src/web/sign-in.tsx": [
    'import { wordsFor } from "../mobile/wording.ts";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/web/testing/screen.tsx": [
    'import { SignInScreen } from "../../mobile/sign-in.tsx";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/web/field.tsx": [
    'import { View } from "react-native";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/web/back.tsx": [
    'import { router } from "expo-router";',
    "imports neither React Native, Expo nor the package's src/mobile",
  ],
  "src/web/session.tsx": [
    'import { createAuth } from "../server/auth.ts";',
    "can't reach server code",
  ],
  "src/mobile/web-screen.tsx": [
    'export { SignInScreen } from "../web/sign-in.tsx";',
    "never import the package's src/web",
  ],
  "src/client/web-wording.ts": [
    'export type { WebAccountScreenKey } from "../web/wording.ts";',
    "never import the package's src/web",
  ],
  "src/mobile/fields.tsx": [
    'export { TextField } from "@quintal/ui/web";',
    "only web apps and sites (apps/*/web, apps/*/site)",
  ],
  "src/server/tanstack.ts": ['import "@tanstack/ai";', "packages/ai/src/server/tanstack.ts"],
  "src/server/gemini.ts": [
    'import { createGeminiChat } from "@tanstack/ai-gemini";',
    "packages/ai/src/server/tanstack.ts",
  ],
  "src/server/generate.ts": [
    'import type { AnyTextAdapter } from "@tanstack/ai";',
    "packages/ai/src/server/tanstack.ts",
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
  "src/client/adapters/http.ts": 'import "../../contracts/schemas.ts";',
  "src/client/index.ts": 'import "@quintal/auth/contracts";',
  "src/mobile/sign-in.tsx": 'import "../contracts/schemas.ts";',
  "src/mobile/account.tsx": 'export { Button } from "@quintal/ui/mobile";',
  "src/web/sign-in.tsx": 'export { Button } from "@quintal/ui/shadcn/button";',
  "src/web/sign-up.tsx": 'export { TextField } from "@quintal/ui/web";',
  "src/web/problem.tsx": 'export { emailErrorCodes } from "../contracts/schemas.ts";',
  "src/web/social.tsx": 'export { wordsFor } from "../client/screen-product.ts";',
  "src/mobile/two-step.tsx": 'export { wordsFor } from "../client/screen-product.ts";',
  "src/error-reporting/reports.ts": 'export { z } from "zod";',
  "src/error-reporting/local.ts": 'export { asError } from "./reports.ts";',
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

const timerSource =
  'import { setTimeout } from "node:timers/promises"; export const pause = setTimeout;';
const timersInSpecs = lint.apps({
  "server/timer.spec.ts": timerSource,
  "client/timer.spec.ts": timerSource,
  "web/timer.spec.ts": timerSource,
});

test("the test-file timer restriction still applies under server, client and web", () => {
  const result = timersInSpecs();
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  expect(diagnostics).toHaveLength(3);
  for (const diagnostic of diagnostics) {
    expect(diagnostic).toContain("eslint(no-restricted-imports)");
  }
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

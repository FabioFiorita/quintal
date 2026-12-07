import { expect, test } from "vitest";
import { lintAppSnippets, lintPackageSnippets } from "./lint-snippet.ts";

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
  "mobile/src/app/_layout.tsx": [
    'export const options = { title: "New list", presentation: "modal" };',
    "sheet(title)",
  ],
  "mobile/src/app/subscribe-options.ts": [
    'export const options = (newcomer: boolean) => ({ presentation: newcomer ? "card" : "modal" });',
    "sheet(title)",
  ],
  "mobile/src/ui/quick-add.tsx": [
    'import { KeyboardAvoidingView } from "react-native";\nexport const QuickAdd = () => <KeyboardAvoidingView behavior="padding" />;',
    "KeyboardScreen",
  ],
  "site/src/later.astro": [
    "<script>window.setTimeout(() => console.log('later'), 100);</script>",
    "scheduler",
  ],
  "client/src/features/account/rename.ts": [
    'import type { QueryClient } from "@tanstack/react-query";\nexport const renamed = (queryClient: QueryClient, name: string) => queryClient.setQueryData(["example", "session"], { name });',
    "settleCachedQuery",
  ],
  "mobile/src/subscription.ts": [
    'import type { QueryClient } from "@tanstack/react-query";\nexport const subscribed = (queryClient: QueryClient) => queryClient["setQueriesData"]({ queryKey: ["example"] }, { active: true });',
    "settleCachedQuery",
  ],
  "i18n/src/numbers.ts": [
    'export const amount = (value: number) => new Intl.NumberFormat("en").formatToParts(value).map((part) => part.value).join("");',
    "Hermes on iPhone",
  ],
  "mobile/src/count.tsx": [
    'const format = new Intl.NumberFormat("pt-BR");\nexport const Count = ({ value }: { value: number }) => <>{format["formatToParts"](value).length}</>;',
    "Hermes on iPhone",
  ],
  "web/src/features/notes/rename.tsx": [
    'import { useState } from "react";\nexport const Rename = () => { const [name, setName] = useState(""); return <form onSubmit={() => setName("")}><input value={name} /></form>; };',
    "@tanstack/react-form",
  ],
} satisfies Record<string, [string, string]>;

test("product lint rejects prose, ad hoc scheduling and unguarded cache writes", () => {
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

test("product lint preserves tooling, compiler directives, local timer-shaped APIs and guarded cache writes", () => {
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
    "mobile/src/app/sheets.tsx":
      'export const options = (sheet: (title: string) => object) => ({ ...sheet("New list"), presentation: undefined });',
    "mobile/src/ui/quick-add.tsx":
      'import { KeyboardScreen } from "@quintal/ui/mobile";\nexport const QuickAdd = () => <KeyboardScreen>{null}</KeyboardScreen>;',
    "client/src/features/account/rename.ts":
      'import { settleCachedQuery, type CachedChange } from "@quintal/api/client";\nimport type { QueryClient } from "@tanstack/react-query";\nexport const renamed = (queryClient: QueryClient, change: CachedChange<string>, name: string) => settleCachedQuery(queryClient, ["example", "session"], change, name);',
    "client/src/features/account/rename.spec.ts":
      'import { QueryClient } from "@tanstack/react-query";\nnew QueryClient().setQueryData(["example", "session"], null);',
    "i18n/src/numbers.ts":
      'export const amount = (value: number) => new Intl.NumberFormat("en").format(value).replace("-", "−");',
    "server/src/features/occurrences.pure.ts":
      'export const hour = (instant: Date) => new Intl.DateTimeFormat("en", { hour: "numeric" }).formatToParts(instant);',
    "web/src/features/notes/rename.tsx":
      'import { useForm } from "@tanstack/react-form";\nexport const Rename = () => { const form = useForm({ defaultValues: { name: "" } }); return <form onSubmit={() => void form.handleSubmit()} />; };',
    "web/src/features/notes/rename.spec.tsx": "export const Plain = () => <form />;",
    "client/src/features/account/testing.ts":
      'import type { QueryClient } from "@tanstack/react-query";\nexport const signedIn = (queryClient: QueryClient) => queryClient.setQueryData(["example", "session"], null);',
  });
  expect(result.status, result.stdout).toBe(0);
});

const routerPush = {
  "mobile/src/features/lists/open.tsx":
    'import { useRouter } from "expo-router";\nexport const useOpen = () => { const router = useRouter(); return () => router.push("/lists"); };',
  "mobile/src/features/lists/global.ts":
    'import { router as nav } from "expo-router";\nexport const open = () => nav.push("/lists");',
  "mobile/src/features/lists/inline.tsx":
    'import { useRouter } from "expo-router";\nexport const useOpen = () => () => useRouter().push("/lists");',
  "mobile/src/features/lists/destructured.tsx":
    'import { useRouter } from "expo-router";\nexport const useOpen = () => { const { push } = useRouter(); return push; };',
};

const routerNavigate = {
  "mobile/src/features/lists/open.tsx":
    'import { useRouter } from "expo-router";\nexport const useOpen = () => { const router = useRouter(); return () => router.navigate("/lists"); };',
  "mobile/src/features/lists/global.ts":
    'import { router } from "expo-router";\nexport const open = () => router.navigate("/lists");',
  "mobile/src/features/lists/items.ts":
    'export const add = (items: string[]) => items.push("milk");',
  "mobile/src/features/lists/open.spec.tsx":
    'import { router } from "expo-router";\nexport const open = () => router.push("/lists");',
};

test("phone screens move with router.navigate, never router.push", () => {
  const rejectedResult = lintAppSnippets(routerPush);
  expect(rejectedResult.status, rejectedResult.stdout).toBe(1);
  for (const path of Object.keys(routerPush)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*router\\.navigate.*product-rules\\(router-navigate\\)`,
      ),
    );
  }
  const packageResult = lintPackageSnippets({
    "src/mobile/sign-in.tsx":
      'import { router } from "expo-router";\nexport const open = () => router.push("/forgot-password");',
  });
  expect(packageResult.stdout).toContain("product-rules(router-navigate)");

  const acceptedResult = lintAppSnippets(routerNavigate);
  expect(acceptedResult.status, acceptedResult.stdout).toBe(0);
});

test("phone screens ask whether they are wide only through useWideScreen", () => {
  const rejected = {
    "mobile/src/features/lists/split.tsx":
      'import { useWindowDimensions } from "react-native";\nexport const useSplit = () => useWindowDimensions().width > 800;',
    "mobile/src/features/lists/size.ts":
      'import { Dimensions } from "react-native";\nexport const wide = () => Dimensions.get("window").width > 800;',
    "mobile/src/features/lists/card.tsx":
      'import { View } from "react-native";\nexport const Card = () => <View className="w-full md:w-1/2" />;',
    "mobile/src/features/lists/rows.tsx":
      'import { FlatList } from "react-native";\nexport const Rows = ({ dense }: { dense: boolean }) => <FlatList data={[]} renderItem={() => null} contentInsetAdjustmentBehavior="automatic" contentContainerClassName={`px-4 ${dense ? "landscape:px-2" : ""}`} />;',
  };
  const rejectedResult = lintAppSnippets(rejected);
  expect(rejectedResult.status, rejectedResult.stdout).toBe(1);
  for (const path of Object.keys(rejected)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*useWideScreen.*product-rules\\(window-size\\)`,
      ),
    );
  }
  const packageResult = lintPackageSnippets({
    "src/mobile/panel.tsx":
      'import { useWindowDimensions } from "react-native";\nexport const usePanel = () => useWindowDimensions();',
  });
  expect(packageResult.stdout).toContain("product-rules(window-size)");

  const acceptedResult = lintAppSnippets({
    "mobile/src/features/lists/split.tsx":
      'import { readableWidth, useWideScreen } from "../../ui/index.ts";\nimport { View } from "react-native";\nexport const Split = () => <View className={useWideScreen() ? `flex-row ${readableWidth}` : "rounded-md"} />;',
    "mobile/src/features/lists/split.spec.tsx":
      'import { useWindowDimensions } from "react-native";\nexport const useSize = () => useWindowDimensions();',
  });
  expect(acceptedResult.status, acceptedResult.stdout).toBe(0);
});

test("phone screens keep their scroll view directly under the screen", () => {
  const rejectedResult = lintAppSnippets({
    "mobile/src/features/reports/screen.tsx":
      'import { ScrollView, View } from "react-native";\nexport const Reports = () => <View className="flex-1 bg-background"><ScrollView className="flex-1" contentInsetAdjustmentBehavior="automatic" /></View>;',
    "mobile/src/features/today/screen.tsx":
      'import { FlatList, View } from "react-native";\nexport const Today = ({ ready }: { ready: boolean }) => <View className="flex-1">{ready ? <FlatList data={[]} renderItem={() => null} contentInsetAdjustmentBehavior="automatic" /> : null}</View>;',
  });
  expect(rejectedResult.status, rejectedResult.stdout).toBe(1);
  for (const path of ["reports", "today"]) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `features/${path}/screen\\.tsx:\\d+:\\d+: .*directly under the screen.*product-rules\\(scroll-root\\)`,
      ),
    );
  }

  const acceptedResult = lintAppSnippets({
    "mobile/src/features/reports/screen.tsx":
      'import { ScrollView } from "react-native";\nexport const Reports = () => <><ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" /></>;',
    "mobile/src/features/lists/tags.tsx":
      'import { ScrollView, View } from "react-native";\nexport const Tags = () => <View><ScrollView horizontal contentInsetAdjustmentBehavior="automatic" /></View>;',
  });
  expect(acceptedResult.status, acceptedResult.stdout).toBe(0);
});

test("phone switches sit centered in their row", () => {
  const rejectedResult = lintPackageSnippets({
    "src/mobile/switch-row.tsx":
      'import { Switch as Toggle, Text, View } from "react-native";\nexport const Row = () => <View className="min-h-12 flex-row items-center"><Text>Alerts</Text><Toggle value /></View>;',
    "src/mobile/lone-switch.tsx":
      'import { Switch, View } from "react-native";\nexport const Row = () => <View className="min-h-12 flex-row items-center"><Switch value /></View>;',
  });
  expect(rejectedResult.status, rejectedResult.stdout).toBe(1);
  for (const path of ["switch-row", "lone-switch"]) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(`${path}\\.tsx:\\d+:\\d+: .*View of its own.*product-rules\\(switch-alignment\\)`),
    );
  }

  const acceptedResult = lintPackageSnippets({
    "src/mobile/switch-row.tsx":
      'import { Switch, Text, View } from "react-native";\nexport const Row = () => <View className="flex-row items-center"><Text>Alerts</Text><View><Switch value /></View></View>;',
  });
  expect(acceptedResult.status, acceptedResult.stdout).toBe(0);
});

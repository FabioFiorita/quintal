import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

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
  "desktop/src/sleep.mjs": [
    'export { setTimeout as sleep } from "node:timers/promises";',
    "scheduler",
  ],
  "mobile/src/form.tsx": [
    'import { ScrollView } from "react-native";\nexport const Form = () => <ScrollView className="flex-1" />;',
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
  "mobile/src/app/stock-options.ts": [
    'export const options = { title: "Correct stock", presentation: "formSheet", sheetAllowedDetents: "fitToContents" };',
    'sheet(title, { height: "content" })',
  ],
  "mobile/src/features/stock/screen.tsx": [
    'import { ActionScreen, Button, TextField } from "../../ui/index.ts";\nexport const Stock = ({ save }: { save: () => void }) => <ActionScreen><TextField label="Count" value="" onChange={() => undefined} /><Button label="Save" onPress={save} /></ActionScreen>;',
    "goes in MainAction",
  ],
  "mobile/src/features/notes/screen.tsx": [
    'import { Button, FormScreen } from "../../ui/index.ts";\nexport const Note = ({ save }: { save: () => void }) => <FormScreen><Button kind={save ? "primary" : "secondary"} label="Save" onPress={save} /></FormScreen>;',
    "FormScreen is for pages without a main action",
  ],
  "mobile/src/features/photo/screen.tsx": [
    'import { FormScreen, SecondaryAction } from "../../ui/index.ts";\nexport const Photo = ({ choose }: { choose: () => void }) => <FormScreen><SecondaryAction label="Choose a photo" onPress={choose} /></FormScreen>;',
    "SecondaryAction right under it",
  ],
  "site/src/later.astro": [
    "<script>window.setTimeout(() => console.log('later'), 100);</script>",
    "scheduler",
  ],
  "client/src/features/account/rename.ts": [
    'import type { QueryClient } from "@tanstack/react-query";\nexport const renamed = (queryClient: QueryClient, name: string) => queryClient.setQueryData(["example", "session"], { name });',
    "settleCachedQuery",
  ],
  "i18n/src/numbers.ts": [
    'export const amount = (value: number) => new Intl.NumberFormat("en").formatToParts(value).map((part) => part.value).join("");',
    "Hermes on iPhone",
  ],
  "mobile/src/features/reports/share.tsx": [
    'import { Button } from "../../ui/index.ts";\nexport const Share = ({ pdf, share }: { pdf: { isPending: boolean }; share: () => void }) => <Button label={pdf.isPending ? "Preparing the report" : "Share"} disabled={pdf.isPending} onPress={share} />;',
    "loading={mutation.isPending}",
  ],
  "mobile/src/features/sharing/invitations.tsx": [
    'import { Button } from "../../ui/index.ts";\nexport const Invitation = ({ acceptance, refusal }: { acceptance: { isPending: boolean; mutate: () => void }; refusal: { isPending: boolean; mutate: () => void } }) => { const busy = acceptance.isPending || refusal.isPending; return <><Button kind="secondary" label="Decline" disabled={busy} onPress={refusal.mutate} /><Button label="Accept" disabled={busy} onPress={acceptance.mutate} /></>; };',
    "loading={mutation.isPending}",
  ],
  "mobile/src/features/tags/new-tag-row.tsx": [
    'import { IconButton } from "../../ui/index.ts";\nexport const NewTagRow = ({ newTag }: { newTag: { name: string; adding: boolean; add: () => void } }) => <IconButton icon="submit" kind="primary" label="Add tag" disabled={newTag.name === "" || newTag.adding} onPress={newTag.add} />;',
    "loading={mutation.isPending}",
  ],
  "web/src/features/lists/create.tsx": [
    'import { Button } from "@quintal/ui/web";\nexport const Create = ({ pending }: { pending: boolean }) => <Button type="submit" disabled={pending} aria-busy={pending || undefined}>Create</Button>;',
    "loading={mutation.isPending}",
  ],
  "web/src/features/list/add.tsx": [
    'import { IconButton } from "@quintal/ui/web";\nimport { LoaderCircleIcon, PlusIcon } from "lucide-react";\nexport const Add = ({ adding }: { adding: { isPending: boolean } }) => <IconButton type="submit" label="Add" loading={adding.isPending}>{adding.isPending ? <LoaderCircleIcon /> : <PlusIcon />}</IconButton>;',
    "loading={mutation.isPending}",
  ],
  "web/src/features/notes/rename.tsx": [
    'import { useState } from "react";\nexport const Rename = () => { const [name, setName] = useState(""); return <form onSubmit={() => setName("")}><input value={name} /></form>; };',
    "@tanstack/react-form",
  ],
} satisfies Record<string, [string, string]>;

const rejectedResult = lint.apps(
  Object.fromEntries(Object.entries(rejected).map(([path, [source]]) => [path, source])),
);

test("product lint rejects prose, ad hoc scheduling and unguarded cache writes", () => {
  const result = rejectedResult();
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error/"));
  for (const [path, [, message]] of Object.entries(rejected)) {
    expect(
      diagnostics.find((line) => line.includes(`${path}:`) && line.includes(message)),
      result.stdout,
    ).toBeDefined();
  }
});

const preserved = lint.apps({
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
  "mobile/src/features/stock/screen.tsx":
    'import { ActionScreen, Button, MainAction, SecondaryAction } from "../../ui/index.ts";\nexport const Stock = ({ save, remove }: { save: () => void; remove: () => void }) => <ActionScreen><MainAction label="Save" onPress={save} /><SecondaryAction label="Scan the box" onPress={save} /><Button kind="danger" label="Delete" onPress={remove} /><Button kind="secondary" label="Same price" onPress={save} /></ActionScreen>;',
  "mobile/src/features/privacy/screen.tsx":
    'import { FormScreen, Text } from "../../ui/index.ts";\nexport const Privacy = () => <FormScreen><Text>We keep your doses on your phone.</Text></FormScreen>;',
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
  "mobile/src/features/tags/tag-sheet.tsx":
    'import { Button } from "../../ui/index.ts";\nexport const TagSheet = ({ rename, removal }: { rename: { isPending: boolean; mutate: () => void }; removal: { isPending: boolean; mutate: () => void } }) => { const busy = rename.isPending || removal.isPending; return <><Button label="Save" disabled={removal.isPending} loading={rename.isPending} onPress={() => { if (!busy) rename.mutate(); }} /><Button kind="danger" label="Delete" disabled={busy} loading={removal.isPending} onPress={removal.mutate} /></>; };',
  "web/src/features/list/add-item.tsx":
    'import { IconButton } from "@quintal/ui/web";\nimport { PlusIcon, SparklesIcon } from "../../../ui/icons.ts";\nexport const AddItem = ({ smartAdd }: { smartAdd: { isPending: boolean } }) => <><IconButton label="Describe items" disabled={smartAdd.isPending}><SparklesIcon /></IconButton><IconButton type="submit" label="Add" loading={smartAdd.isPending}><PlusIcon /></IconButton></>;',
  "web/src/features/account/sign-out.tsx":
    'import { DropdownMenuItem } from "../../ui/menu.tsx";\nexport const SignOut = ({ signOut, done }: { signOut: { isPending: boolean; mutate: () => void }; done: number }) => <><DropdownMenuItem loading={signOut.isPending} onSelect={() => signOut.mutate()}>Sign out</DropdownMenuItem><DropdownMenuItem disabled={done === 0}>Reopen</DropdownMenuItem></>;',
  "client/src/features/account/testing.ts":
    'import type { QueryClient } from "@tanstack/react-query";\nexport const signedIn = (queryClient: QueryClient) => queryClient.setQueryData(["example", "session"], null);',
});

test("product lint preserves tooling, compiler directives, local timer-shaped APIs and guarded cache writes", () => {
  const result = preserved();
  expect(result.stdout).toBe("");
});

const routerPush = {
  "mobile/src/features/lists/open.tsx":
    'import { useRouter } from "expo-router";\nexport const useOpen = () => { const router = useRouter(); return () => router.push("/lists"); };',
  "mobile/src/features/lists/global.ts":
    'import { router as nav } from "expo-router";\nexport const open = () => nav.push("/lists");',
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

const pushed = lint.apps(routerPush);
const pushedInPackage = lint.packages({
  "src/mobile/sign-in.tsx":
    'import { router } from "expo-router";\nexport const open = () => router.push("/forgot-password");',
});
const navigated = lint.apps(routerNavigate);

test("phone screens move with router.navigate, never router.push", () => {
  const rejectedResult = pushed();
  for (const path of Object.keys(routerPush)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*router\\.navigate.*product-rules\\(router-navigate\\)`,
      ),
    );
  }
  expect(pushedInPackage().stdout).toContain("product-rules(router-navigate)");

  const acceptedResult = navigated();
  expect(acceptedResult.stdout).toBe("");
});

const nestedScroll = lint.apps({
  "mobile/src/features/reports/screen.tsx":
    'import { ScrollView, View } from "react-native";\nexport const Reports = () => <View className="flex-1 bg-background"><ScrollView className="flex-1" contentInsetAdjustmentBehavior="automatic" /></View>;',
  "mobile/src/features/today/screen.tsx":
    'import { FlatList, View } from "react-native";\nexport const Today = ({ ready }: { ready: boolean }) => <View className="flex-1">{ready ? <FlatList data={[]} renderItem={() => null} contentInsetAdjustmentBehavior="automatic" /> : null}</View>;',
});
const rootScroll = lint.apps({
  "mobile/src/features/reports/screen.tsx":
    'import { ScrollView } from "react-native";\nexport const Reports = () => <><ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" /></>;',
  "mobile/src/features/lists/tags.tsx":
    'import { ScrollView, View } from "react-native";\nexport const Tags = () => <View><ScrollView horizontal contentInsetAdjustmentBehavior="automatic" /></View>;',
});

const windowSizeInApps = {
  "mobile/src/features/lists/split.tsx":
    'import { useWindowDimensions } from "react-native";\nexport const useSplit = () => useWindowDimensions().width > 800;',
  "mobile/src/features/lists/size.ts":
    'import { Dimensions } from "react-native";\nexport const wide = () => Dimensions.get("window").width > 800;',
  "mobile/src/features/lists/card.tsx":
    'import { View } from "react-native";\nexport const Card = () => <View className="w-full md:w-1/2" />;',
  "mobile/src/features/lists/rows.tsx":
    'import { FlatList } from "react-native";\nexport const Rows = ({ dense }: { dense: boolean }) => <FlatList data={[]} renderItem={() => null} contentInsetAdjustmentBehavior="automatic" contentContainerClassName={`px-4 ${dense ? "landscape:px-2" : ""}`} />;',
};

const sizedInApps = lint.apps(windowSizeInApps);
const sizedInPackage = lint.packages({
  "src/mobile/panel.tsx":
    'import { useWindowDimensions } from "react-native";\nexport const usePanel = () => useWindowDimensions();',
});
const wideScreen = lint.apps({
  "mobile/src/features/lists/split.tsx":
    'import { readableWidth, useWideScreen } from "../../ui/index.ts";\nimport { View } from "react-native";\nexport const Split = () => <View className={useWideScreen() ? `flex-row ${readableWidth}` : "rounded-md"} />;',
  "mobile/src/features/lists/split.spec.tsx":
    'import { useWindowDimensions } from "react-native";\nexport const useSize = () => useWindowDimensions();',
});

test("phone apps and mobile packages ask whether the screen is wide only through useWideScreen", () => {
  const rejectedResult = sizedInApps();
  for (const path of Object.keys(windowSizeInApps)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*useWideScreen.*product-rules\\(window-size\\)`,
      ),
    );
  }
  expect(sizedInPackage().stdout).toMatch(
    /panel\.tsx:\d+:\d+: .*useWideScreen.*product-rules\(window-size\)/,
  );

  const acceptedResult = wideScreen();
  expect(acceptedResult.stdout).toBe("");
});

test("phone screens keep their scroll view directly under the screen", () => {
  const rejectedResult = nestedScroll();
  for (const path of ["reports", "today"]) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `features/${path}/screen\\.tsx:\\d+:\\d+: .*directly under the screen.*product-rules\\(scroll-root\\)`,
      ),
    );
  }

  const acceptedResult = rootScroll();
  expect(acceptedResult.stdout).toBe("");
});

const switchInRow = lint.packages({
  "src/mobile/switch-row.tsx":
    'import { Switch as Toggle, Text, View } from "react-native";\nexport const Row = () => <View className="min-h-12 flex-row items-center"><Text>Alerts</Text><Toggle value /></View>;',
  "src/mobile/lone-switch.tsx":
    'import { Switch, View } from "react-native";\nexport const Row = () => <View className="min-h-12 flex-row items-center"><Switch value /></View>;',
});
const switchInOwnView = lint.packages({
  "src/mobile/switch-row.tsx":
    'import { Switch, Text, View } from "react-native";\nexport const Row = () => <View className="flex-row items-center"><Text>Alerts</Text><View><Switch value /></View></View>;',
});

test("phone switches sit centered in their row", () => {
  const rejectedResult = switchInRow();
  for (const path of ["switch-row", "lone-switch"]) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(`${path}\\.tsx:\\d+:\\d+: .*View of its own.*product-rules\\(switch-alignment\\)`),
    );
  }

  const acceptedResult = switchInOwnView();
  expect(acceptedResult.stdout).toBe("");
});

const linkActionsInApps = {
  "web/src/features/sign-in/create.tsx":
    'import { Button } from "@quintal/ui/web";\nexport const Create = ({ go }: { go: () => void }) => <Button variant="link" onClick={go}>Create an account</Button>;',
  "web/src/features/sign-in/back.tsx":
    'import { buttonVariants } from "@quintal/ui/shadcn/button";\nexport const back = buttonVariants({ variant: "link", className: "w-fit" });',
  "web/src/features/account/leave.tsx":
    'import { AlertDialogCancel } from "@quintal/ui/shadcn/alert-dialog";\nexport const Leave = ({ quiet }: { quiet: boolean }) => <AlertDialogCancel variant={quiet ? "link" : "outline"}>Not now</AlertDialogCancel>;',
  "site/src/components/header.tsx":
    'import { buttonVariants } from "@quintal/ui/shadcn/button";\nexport const signIn = buttonVariants({ variant: `link` });',
};
const linkActionsInPackages = {
  "src/web/skip.tsx":
    'import { Button } from "@quintal/ui/web";\nexport const Skip = ({ skip }: { skip: () => void }) => <Button type="button" variant={"link"} onClick={skip}>Skip</Button>;',
};
const realButtonsAndLinks = {
  "web/src/features/sign-in/create.tsx":
    'import { Button } from "@quintal/ui/web";\nexport const Create = ({ go }: { go: () => void }) => <Button variant="outline" size="lg" onClick={go}>I already have an account</Button>;',
  "web/src/features/sign-in/back.tsx":
    'import { buttonVariants } from "@quintal/ui/shadcn/button";\nexport const back = buttonVariants({ variant: "outline", size: "lg", className: "w-fit" });',
  "web/src/features/account/legal.tsx":
    'export const Privacy = () => <a className="text-sm text-muted-foreground underline underline-offset-4" href="https://tastik.example/privacy">Privacy</a>;',
  "mobile/src/features/terms/screen.tsx":
    'import { TextLink } from "../../ui/index.ts";\nexport const Privacy = () => <TextLink label="Privacy Policy" href="/account/privacy" />;',
};

const linkActions = lint.apps(linkActionsInApps);
const linkActionInPackage = lint.packages(linkActionsInPackages);
const realActions = lint.apps(realButtonsAndLinks);

test("web actions are buttons, never shadcn's underlined link look, in apps, sites and shared packages", () => {
  const rejectedInApps = linkActions();
  for (const path of Object.keys(linkActionsInApps)) {
    expect(rejectedInApps.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*variant="outline".*product-rules\\(no-link-variant\\)`,
      ),
    );
  }
  expect(linkActionInPackage().stdout).toMatch(
    /skip\.tsx:\d+:\d+: .*Forgot password.*product-rules\(no-link-variant\)/,
  );

  expect(realActions().stdout).toBe("");
});

const manualMemos = {
  "web/src/features/lists/totals.tsx":
    'import { useMemo as remember } from "react";\nexport const useTotal = (counts: number[]) => remember(() => counts.length, [counts]);',
  "mobile/src/ui/hooks/use-press.ts":
    'import * as Hooks from "react";\nexport const usePress = (press: () => void) => Hooks.useCallback(press, [press]);',
  "web/src/features/lists/row.tsx": "export const Row = React.memo(() => <p>Milk</p>);",
  "web/src/features/lists/cached.tsx":
    'export function Cached() { "use memo"; return <p>Milk</p>; }',
  "mobile/src/features/lists/skipped.tsx":
    'export function Skipped() { "use no memo"; return null; }',
  "mobile/src/features/lists/forgotten.tsx":
    '"use no forget";\nexport const Forgotten = () => null;',
};

const memoizedByHand = lint.apps(manualMemos);
const memoizedInPackage = lint.packages({
  "src/ui/hooks/use-label.ts":
    'import { useCallback } from "react";\nexport const useLabel = () => useCallback(() => "Milk", []);',
});
const leftToTheCompiler = lint.apps({
  "web/src/features/lists/totals.tsx":
    'import { useState } from "react";\nexport const useTotal = (counts: number[]) => { const [extra] = useState(1); return counts.length + extra; };',
  "web/src/features/lists/cache.ts":
    "export const read = (cache: { memo: (key: string) => string }) => cache.memo('lists');",
  "web/src/features/lists/client.tsx": '"use client";\nexport const Client = () => <p>Milk</p>;',
});

test("compiled code leaves memoization to the React Compiler", () => {
  const rejectedResult = memoizedByHand();
  for (const path of Object.keys(manualMemos)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*React Compiler.*product-rules\\(no-manual-memo\\)`,
      ),
    );
  }
  expect(memoizedInPackage().stdout).toContain("product-rules(no-manual-memo)");

  const acceptedResult = leftToTheCompiler();
  expect(acceptedResult.stdout).toBe("");
});

const hooklessFunctions = {
  "web/src/features/lists/label.ts": "export function useLabel(name: string) { return name; }",
  "mobile/src/features/lists/press.ts":
    'import { useState } from "react";\nexport const usePress = () => () => useState(0);',
  "mobile/src/features/lists/total.ts":
    "export const useTotal = function (counts: number[]) { return counts.length; };",
};

const hookless = lint.apps(hooklessFunctions);
const hooklessInPackage = lint.packages({
  "src/mobile/label.ts": "export const useLabel = (name: string) => name;",
});
const realHooks = lint.apps({
  "web/src/features/lists/session.ts":
    'import { use, type Context } from "react";\nexport const useSession = (session: Context<string>) => use(session);',
  "web/src/features/lists/lists.ts":
    "export function useLists(client: { useQuery: () => string[] }) { const lists = client.useQuery(); return lists.map((list) => list.trim()); }",
  "mobile/src/features/lists/total.ts":
    "export const user = (name: string) => name;\nexport const total = (counts: number[]) => counts.length;",
  "mobile/src/features/lists/made.ts":
    "export const made = (create: () => () => string) => { const useMade = create(); return useMade; };",
  "web/src/features/lists/label.spec.ts": "export const useLabel = (name: string) => name;",
  "web/src/testing.tsx": "export const useTestApp = (width: number) => width;",
  "mobile/src/testing/screen.tsx": "export const useTestScreen = (width: number) => width;",
});

test("a function named use calls a hook while it renders", () => {
  const rejectedResult = hookless();
  for (const path of Object.keys(hooklessFunctions)) {
    expect(rejectedResult.stdout).toMatch(
      new RegExp(
        `${path.replaceAll(".", "\\.")}:\\d+:\\d+: .*calls no hooks.*product-rules\\(no-hookless-use-function\\)`,
      ),
    );
  }
  expect(hooklessInPackage().stdout).toContain("product-rules(no-hookless-use-function)");

  const acceptedResult = realHooks();
  expect(acceptedResult.stdout).toBe("");
});

const replacedParts = lint.apps({
  "mobile/src/features/lists/screen.tsx":
    "export const Lists = () => <KeyboardAvoidingView><ListRows /></KeyboardAvoidingView>;",
  "web/src/features/lists/refresh.ts":
    "export const watch = (client: { getMutationCache: () => { subscribe: (listen: () => void) => void } }) => client.getMutationCache().subscribe(() => undefined);",
});
const sharedParts = lint.apps({
  "mobile/src/features/lists/screen.tsx":
    "export const Lists = () => <KeyboardScreen><ListRows /></KeyboardScreen>;",
  "web/src/features/lists/refresh.ts":
    "export const watch = (followChanges: (listen: () => void) => void) => followChanges(() => undefined);",
});

test("screens use KeyboardScreen and followChanges instead of what they replaced", () => {
  expect(replacedParts().stdout).toMatch(/screen\.tsx.*product-rules\(keyboard-screen\)/);
  expect(replacedParts().stdout).toMatch(/refresh\.ts.*product-rules\(no-mutation-cache\)/);
  expect(sharedParts().stdout).toBe("");
});

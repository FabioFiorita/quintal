import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const rejected = {
  "mobile/src/features/lists/screen.tsx": [
    'import { Platform } from "react-native";\nexport const system = Platform.OS;',
    "A screen never asks which phone it is on",
  ],
  "mobile/src/ui/alone.ios.tsx": [
    "export function Alone() {\n  return null;\n}",
    "has no .android version",
  ],
  "mobile/src/ui/renamed.ios.tsx": [
    "export function Renamed() {\n  return null;\n}",
    "Renamed, Other differ from the .android version",
  ],
  "mobile/src/ui/renamed.android.tsx": [
    "export function Other() {\n  return null;\n}",
    "differ from the .ios version",
  ],
  "mobile/src/ui/props.ios.tsx": [
    "export function Field({ label }: { label: string }) {\n  return label;\n}",
    "Field differ from the .android version",
  ],
  "mobile/src/ui/props.android.tsx": [
    "export function Field({ name }: { name: string }) {\n  return name;\n}",
    "Field differ from the .ios version",
  ],
  "mobile/src/ui/one-phone.tsx": [
    'export { Field } from "./props.ios.tsx";',
    'Import "./props", with no extension',
  ],
  "mobile/src/ui/no-extension.tsx": [
    'import { words } from "./words";\nexport const shown = words;',
    "Write the file's extension",
  ],
  "mobile/src/ui/system-menu.tsx": [
    'export { Menu } from "@expo/ui/swift-ui";',
    "What stays on the screen is ours",
  ],
  "mobile/src/ui/segments.ios.tsx": [
    'export { SegmentedControl } from "@expo/ui/community/segmented-control";',
    "What stays on the screen is ours",
  ],
  "mobile/src/features/menu.ios.tsx": [
    'export { FormSheet } from "react-native-screens/experimental";',
    "What stays on the screen is ours",
  ],
  "mobile/src/ui/pop-up.tsx": ['export { Modal } from "react-native";', "Show it in Sheet or Menu"],
  "mobile/src/features/header.tsx": [
    'import { Stack } from "expo-router";\nexport const Header = () => <Stack.Toolbar placement="right" />;',
    "Use HeaderActions",
  ],
  "mobile/src/features/row.tsx": [
    'import { Link } from "expo-router";\nexport const Row = () => <Link href="/"><Link.Menu>{null}</Link.Menu></Link>;',
    "Use HoldMenu",
  ],
  "mobile/src/app/_layout.tsx": [
    "export const options = { headerRight: () => null };",
    "Put header buttons in HeaderActions",
  ],
} as const;

const accepted = {
  "mobile/src/ui/bar.types.ts": "export interface BarProps { readonly label: string }",
  "mobile/src/ui/bar.ios.tsx":
    'import { Stack } from "expo-router";\nimport type { BarProps } from "./bar.types.ts";\n\nexport function Bar({ label }: BarProps) {\n  return <Stack.Toolbar>{label}</Stack.Toolbar>;\n}',
  "mobile/src/ui/bar.android.tsx":
    'import { Platform } from "react-native";\nimport type { BarProps } from "./bar.types.ts";\n\nexport function Bar(props: BarProps) {\n  return `${Platform.Version} ${props.label}`;\n}',
  "mobile/src/ui/bars.tsx": 'export { Bar } from "./bar";\nexport type * from "./bar.types.ts";',
  "mobile/src/integrations/phone.ts":
    'import { Platform } from "react-native";\nexport const system = Platform.OS;',
  "mobile/src/app/_layout.tsx": "export const options = { headerRight: undefined };",
};

const broken = lint.apps(
  Object.fromEntries(Object.entries(rejected).map(([path, [source]]) => [path, source])),
);
const sound = lint.apps(accepted);

test.each(Object.entries(rejected))("%s is sent to the shared part", (path, [, message]) => {
  const reported = broken()
    .stdout.split("\n")
    .filter((line) => line.includes(`/${path}:`));
  expect(reported.join("\n")).toContain(message);
});

test("a shared part with a file for each phone passes, and so do the phone's integrations", () => {
  expect(sound().stdout).toBe("");
});

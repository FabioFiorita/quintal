import type appBabel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const native = (file: string) => new URL(`./native/${file}`, import.meta.url).pathname;
const sharedSetup = new URL("./", import.meta.url).pathname;
const themeCheck = new URL("./theme-check.ts", import.meta.url).pathname;
const escaped = (path: string) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const nativeStandIns = {
  "react-native": native("react-native.tsx"),
  "react-native-gesture-handler/ReanimatedSwipeable": native("reanimated-swipeable.tsx"),
  "react-native-gesture-handler": native("react-native-gesture-handler.tsx"),
  "react-native-keyboard-controller": native("react-native-keyboard-controller.tsx"),
  "react-native-reorderable-list": native("react-native-reorderable-list.tsx"),
  "react-native-safe-area-context": native("react-native-safe-area-context.tsx"),
  "react-native-screens/experimental": native("react-native-screens.tsx"),
  "@expo/ui/community/segmented-control": native("expo-ui-segmented-control.tsx"),
  "@expo/ui/swift-ui/modifiers": native("expo-ui.tsx"),
  "@expo/ui/swift-ui": native("expo-ui.tsx"),
  "expo-router/native-tabs": native("expo-router-native-tabs.tsx"),
  "expo-router/react-navigation": native("expo-router-react-navigation.tsx"),
  "expo-router": native("expo-router.tsx"),
  "expo-glass-effect": native("expo-glass-effect.tsx"),
  "expo-status-bar": native("expo-status-bar.tsx"),
  "expo-system-ui": native("expo-system-ui.ts"),
  "expo-camera": native("expo-camera.tsx"),
  "expo-secure-store": native("expo-secure-store.ts"),
  "expo-video": native("expo-video.tsx"),
  "expo/fetch": native("expo-fetch.ts"),
  expo: native("expo.ts"),
  "expo-clipboard": native("expo-clipboard.ts"),
  "expo-localization": native("expo-localization.ts"),
  "@react-native-community/datetimepicker": native("datetimepicker.tsx"),
  "react-native-webview": native("react-native-webview.tsx"),
  "react-native-svg": native("react-native-svg.tsx"),
  "react-native-reanimated": native("react-native-reanimated.tsx"),
  uniwind: native("uniwind.tsx"),
  "lucide-react-native": "lucide-react",
};

const extensions = [".ts", ".tsx", ".js", ".mjs", ".jsx", ".json"];

const phone = (system: "ios" | "android", include: string, exclude?: string) => ({
  extends: true as const,
  resolve: {
    extensions: [
      ...extensions.slice(0, 2).map((extension) => `.${system}${extension}`),
      ...extensions,
    ],
  },
  test: { name: system, include: [include], exclude: exclude ? [exclude] : [] },
});

export function phoneScreenTests({
  babel,
  folder = "src",
}: {
  babel: typeof appBabel;
  folder?: "src" | "src/mobile";
}) {
  return defineConfig({
    plugins: [
      react(),
      babel({
        include: /\/src\/.*\.[jt]sx?$/,
        exclude: [/\/src\/(?:[^/]+\/)*testing\//, new RegExp(`^${escaped(sharedSetup)}`)],
        presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
      }),
    ],
    resolve: { alias: nativeStandIns },
    test: {
      globalSetup: [themeCheck],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: "chromium" }],
      },
      projects: [
        phone("ios", `${folder}/**/*.spec.tsx`, "**/*.android.spec.tsx"),
        phone("android", `${folder}/**/*.android.spec.tsx`),
      ],
    },
  });
}

import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

const native = (file: string) => new URL(`./src/testing/native/${file}`, import.meta.url).pathname;

export default mergeConfig(
  shared,
  defineConfig({
    plugins: [
      react(),
      babel({
        include: /\/src\/.*\.[jt]sx?$/,
        exclude: /\/src\/testing\//,
        presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
      }),
    ],
    resolve: {
      alias: {
        "react-native": native("react-native.tsx"),
        "react-native-gesture-handler": native("react-native-gesture-handler.tsx"),
        "react-native-reorderable-list": native("react-native-reorderable-list.tsx"),
        "react-native-safe-area-context": native("react-native-safe-area-context.ts"),
        "expo-router": native("expo-router.tsx"),
        "expo-status-bar": native("expo-status-bar.tsx"),
        "expo-clipboard": native("expo-clipboard.ts"),
        uniwind: native("uniwind.tsx"),
        "lucide-react-native": "lucide-react",
      },
    },
    test: {
      include: ["src/**/*.spec.tsx"],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: "chromium" }],
      },
    },
  }),
);

import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    plugins: [
      react(),
      babel({
        include: /\/src\/web\/.*\.[jt]sx?$/,
        exclude: /\/src\/web\/testing\//,
        presets: [reactCompilerPreset({ panicThreshold: "all_errors" })],
      }),
    ],
    test: {
      include: ["src/web/**/*.spec.tsx"],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: "chromium" }, { browser: "webkit" }],
      },
    },
  }),
);

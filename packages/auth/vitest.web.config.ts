import { serveSandboxes } from "@quintal/api/sandbox/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared, { webBrowsers } from "../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    plugins: [
      serveSandboxes(import.meta.resolve("./src/sandbox/open.ts")),
      react({
        include: /\/src\/.*\.[jt]sx?$/,
        exclude: [/\/node_modules\//, /\/src\/ui\/shadcn\//, /\/src\/web\/testing\//],
        compiler: { panicThreshold: "all_errors" },
      }),
    ],
    test: {
      include: ["src/web/**/*.spec.tsx"],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: webBrowsers,
      },
    },
  }),
);

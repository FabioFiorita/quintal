import { serveSandboxes } from "@quintal/sandbox/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";
import web from "./vite.config.ts";
import { revenueCatTestStore } from "./vitest-revenuecat-store.ts";

export default mergeConfig(
  web,
  mergeConfig(
    shared,
    defineConfig({
      base: "/",
      plugins: [serveSandboxes(import.meta.resolve("@tastik/server/sandbox"))],
      test: {
        include: ["src/**/*.spec.tsx", "src/integrations/purchases/*.spec.ts"],
        maxWorkers: 1,
        browser: {
          commands: revenueCatTestStore,
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: [{ browser: "chromium" }, { browser: "webkit" }],
        },
      },
    }),
  ),
);

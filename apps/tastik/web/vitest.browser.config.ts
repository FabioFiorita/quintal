import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";
import web from "./vite.config.ts";
import { posthogTransport } from "./vitest-posthog-transport.ts";
import { revenueCatTestStore } from "./vitest-revenuecat-store.ts";

export default mergeConfig(
  web,
  mergeConfig(
    shared,
    defineConfig({
      base: "/",
      test: {
        include: [
          "src/**/*.spec.tsx",
          "src/integrations/**/posthog.spec.ts",
          "src/integrations/**/revenuecat.spec.ts",
        ],
        maxWorkers: 1,
        browser: {
          commands: { ...posthogTransport, ...revenueCatTestStore },
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: [{ browser: "chromium" }, { browser: "webkit" }],
        },
      },
    }),
  ),
);

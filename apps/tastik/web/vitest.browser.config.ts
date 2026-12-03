import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";
import web from "./vite.config.ts";
import { posthogTransport } from "./vitest-posthog-transport.ts";

export default mergeConfig(
  web,
  mergeConfig(
    shared,
    defineConfig({
      base: "/",
      test: {
        include: ["src/**/*.spec.{ts,tsx}"],
        exclude: ["src/**/local.spec.ts", "src/language.spec.ts"],
        maxWorkers: 1,
        browser: {
          commands: posthogTransport,
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: [{ browser: "chromium" }, { browser: "webkit" }],
        },
      },
    }),
  ),
);

import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";
import { analyticsTransport } from "./vitest-analytics-transport.ts";
import web from "./vite.config.ts";

export default mergeConfig(
  web,
  mergeConfig(
    shared,
    defineConfig({
      test: {
        maxWorkers: 1,
        browser: {
          commands: analyticsTransport,
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: [{ browser: "chromium" }],
        },
      },
    }),
  ),
);

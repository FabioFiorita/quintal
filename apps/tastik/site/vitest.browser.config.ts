import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";
import { posthogTransport } from "./vitest-posthog-transport.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: {
      include: ["src/integrations/**/posthog.spec.ts"],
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
);

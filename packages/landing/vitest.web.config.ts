import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    plugins: [react()],
    test: {
      include: ["src/web/**/*.spec.{ts,tsx}"],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        instances: [{ browser: "chromium" }],
      },
    },
  }),
);

import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: {
      env: { VITE_PORCELAIN_INTEGRATIONS: "local" },
      globalSetup: "./testing/setup.ts",
      include: ["src/**/*.spec.ts", "testing/*.spec.ts"],
      testTimeout: 60_000,
      hookTimeout: 60_000,
      expect: { poll: { timeout: 10_000 } },
    },
  }),
);

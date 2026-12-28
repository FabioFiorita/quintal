import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: {
      include: ["src/**/*.spec.ts", "testing/*.spec.ts"],
      testTimeout: 60_000,
      hookTimeout: 60_000,
    },
  }),
);

import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: {
      include: ["*.spec.ts", "src/**/*.spec.ts"],
      exclude: ["src/integrations/**/revenuecat.spec.ts"],
    },
  }),
);

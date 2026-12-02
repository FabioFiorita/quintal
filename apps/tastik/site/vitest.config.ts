import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: { exclude: ["**/node_modules/**", "src/integrations/**/posthog.spec.ts"] },
  }),
);

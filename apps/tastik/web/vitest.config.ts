import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({
    test: { include: ["*.spec.ts", "src/**/local.spec.ts", "src/language.spec.ts"] },
  }),
);

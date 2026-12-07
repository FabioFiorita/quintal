import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({ test: { include: ["src/**/*.spec.ts"], exclude: ["src/web/**"] } }),
);

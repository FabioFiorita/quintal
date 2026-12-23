import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import shared from "./vitest.shared.ts";

export default mergeConfig(
  shared,
  defineConfig({ test: { exclude: [...configDefaults.exclude, "studio/**"] } }),
);

import { defineConfig, mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(shared, defineConfig({ test: { globalSetup: "./testing/setup.ts" } }));

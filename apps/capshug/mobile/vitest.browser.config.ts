import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import { serveSandboxes } from "@quintal/sandbox/vite";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  plugins: [serveSandboxes(async () => (await import("@capshug/server/sandbox")).openSandbox)],
  define: { "process.env.EXPO_PUBLIC_CAPSHUG_VARIANT": "undefined" },
});

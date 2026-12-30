import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import { serveSandboxes } from "@quintal/api/sandbox/vite";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  plugins: [serveSandboxes(import.meta.resolve("@quintal/auth/sandbox/open"))],
});

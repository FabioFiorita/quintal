import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import { serveSandboxes } from "@quintal/api/sandbox/vite";
import { mergeConfig } from "vitest/config";
import shared from "../../tooling/vitest.shared.ts";

export default mergeConfig(mergeConfig(shared, phoneScreenTests()), {
  plugins: [serveSandboxes(import.meta.resolve("@quintal/auth/sandbox/open"))],
});

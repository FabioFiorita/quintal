import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  define: { "process.env.EXPO_PUBLIC_PORCELAIN_ACCOUNT": '"https://account.example.com"' },
});

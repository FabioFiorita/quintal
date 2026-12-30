import { worldOnProcess } from "@porcelain/web/testing/on-process";
import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

let world: Promise<string> | undefined;

const realServer = {
  name: "porcelain-world",
  apply: "serve" as const,
  async config() {
    const target = await (world ??= worldOnProcess());
    const proxied = { target, headers: { origin: target } };
    return { server: { proxy: { "/api": proxied, "/start": proxied } } };
  },
};

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  plugins: [realServer],
  define: { "process.env.EXPO_PUBLIC_PORCELAIN_ACCOUNT": "globalThis.location.origin" },
});

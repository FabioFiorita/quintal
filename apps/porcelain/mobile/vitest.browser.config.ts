import { worldOnProcess } from "@porcelain/web/testing/on-process";
import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import babel from "@rolldown/plugin-babel";
import { mergeConfig, type Plugin, type ViteUserConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

type ProxyOptions = Exclude<
  NonNullable<NonNullable<ViteUserConfig["server"]>["proxy"]>[string],
  string
>;

const onlyBrowsersSend = [
  "origin",
  "referer",
  "cookie",
  "sec-fetch-site",
  "sec-fetch-mode",
  "sec-fetch-dest",
];

let world: Promise<string> | undefined;

const realServer: Plugin = {
  name: "porcelain-world",
  apply: "serve",
  async config() {
    const target = await (world ??= worldOnProcess());
    const asThePhone: ProxyOptions = {
      target,
      configure: (proxy) => {
        proxy.on("proxyReq", (request) => {
          for (const name of onlyBrowsersSend) request.removeHeader(name);
        });
      },
    };
    return { server: { proxy: { "/api": asThePhone, "/start": asThePhone } } };
  },
};

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  plugins: [realServer],
});

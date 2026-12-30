import { phoneScreenTests } from "@quintal/mobile-testing/vitest";
import { serveWorlds } from "@quintal/server/worlds";
import babel from "@rolldown/plugin-babel";
import { mergeConfig } from "vitest/config";
import shared from "../../../tooling/vitest.shared.ts";

export default mergeConfig(mergeConfig(shared, phoneScreenTests({ babel })), {
  plugins: [serveWorlds(async () => (await import("@capshug/server/world")).openWorld)],
  define: { "process.env.EXPO_PUBLIC_CAPSHUG_VARIANT": "undefined" },
});

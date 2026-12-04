import { fileURLToPath, URL as NodeURL } from "node:url";
import { getPlatformProxy } from "wrangler";
import { createApp } from "./src/app.ts";

export async function createTestApp() {
  const platform = await getPlatformProxy<Env>({
    configPath: fileURLToPath(new NodeURL("./wrangler.jsonc", import.meta.url)),
    persist: false,
    remoteBindings: false,
  });
  const app = createApp();
  return {
    app,
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      app.request(input, init, platform.env),
    dispose: platform.dispose,
  };
}

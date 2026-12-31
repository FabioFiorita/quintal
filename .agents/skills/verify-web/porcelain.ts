import { fileURLToPath } from "node:url";
import type { WebApp } from "../../../tooling/verify/web.ts";

const web = new URL("../../../apps/porcelain/web/", import.meta.url);

export const porcelain: WebApp = {
  directory: fileURLToPath(web),
  home: "/",
  features: new URL("features.ts", web),
  env: () => ({}),
  server: { script: new URL("testing/serve.ts", web), env: {} },
  commands: (browser, readRun) => ({
    integrations: browser.commandFor(readRun)("integrations", 0, () => [
      "eval",
      `({ analytics: window.__porcelain?.analytics() ?? null, errors: window.__porcelain?.errors() ?? null })`,
    ]),
  }),
};

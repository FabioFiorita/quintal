import { fileURLToPath } from "node:url";
import type { SiteApp } from "../../../../tooling/verify/site.ts";

const site = new URL("../../../../apps/porcelain/site/", import.meta.url);

export const porcelain: SiteApp = {
  directory: fileURLToPath(site),
  features: new URL("features.ts", site),
  buildEnv: { PUBLIC_PORCELAIN_INTEGRATIONS: "local" },
  commands: (browser, readRun) => ({
    integrations: browser.commandFor(readRun)("integrations", 0, () => [
      "eval",
      `({ analytics: window.__porcelain?.analytics() ?? null, errors: window.__porcelain?.errors() ?? null })`,
    ]),
  }),
};

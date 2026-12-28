import { fileURLToPath } from "node:url";
import type { SiteApp } from "../../../tooling/verify/site.ts";

const site = new URL("../../../apps/porcelain/site/", import.meta.url);

export const porcelain: SiteApp = {
  directory: fileURLToPath(site),
  features: new URL("features.ts", site),
  buildEnv: {},
  commands: () => ({}),
};

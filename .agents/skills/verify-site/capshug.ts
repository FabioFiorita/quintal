import { fileURLToPath } from "node:url";
import type { SiteApp } from "../../../tooling/verify/site.ts";

const site = new URL("../../../apps/capshug/site/", import.meta.url);

export const capshug: SiteApp = {
  directory: fileURLToPath(site),
  features: new URL("features.ts", site),
  buildEnv: { PUBLIC_CAPSHUG_INTEGRATIONS: "local" },
  commands: (browser, readRun) => {
    const command = browser.command.bind(browser, readRun);
    return {
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__capshug?.analytics() ?? null, errors: window.__capshug?.errors() ?? null })`,
      ]),
      "app-store": command("app-store", 0, () => [
        "eval",
        `Array.from(document.querySelectorAll('a[href^="https://apps.apple.com/"]'), (link) => ({ label: link.textContent.trim(), href: link.href }))`,
      ]),
    };
  },
};

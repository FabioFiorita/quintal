import { porcelainDesktop } from "../../../../apps/porcelain/desktop/project.ts";
import {
  ensureElectron,
  handOverLink,
  sandboxMode,
} from "../../../../apps/porcelain/desktop/testing/launch.ts";
import type { DesktopApp } from "../../../../tooling/verify/desktop.ts";

export const porcelain: DesktopApp = {
  project: porcelainDesktop,
  features: new URL("../../../../apps/porcelain/web/features.ts", import.meta.url),
  ensureElectron,
  server: new URL("../../../../apps/porcelain/web/testing/serve.ts", import.meta.url),
  sandboxMode,
  handOverLink,
  commands: (browser, readRun) => {
    const command = browser.commandFor(readRun);
    return {
      inspect: command("inspect", 0, () => [
        "eval",
        `Promise.resolve(window.porcelainComputer?.localDaemon()).then((localDaemon) => ({
          url: location.href,
          language: document.documentElement.lang,
          heading: document.querySelector("h1")?.textContent ?? null,
          localDaemon,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        }))`,
      ]),
    };
  },
};

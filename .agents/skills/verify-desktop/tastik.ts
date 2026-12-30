import {
  buildDesktop,
  desktopDirectory,
  packagedAppImage,
} from "../../../apps/tastik/desktop/scripts/build.ts";
import {
  ensureElectron,
  handOverLink,
  sandboxMode,
} from "../../../apps/tastik/desktop/testing/launch.ts";
import type { DesktopApp } from "../../../tooling/verify/desktop.ts";

export const tastik: DesktopApp = {
  directory: desktopDirectory,
  scheme: "tastik",
  packaged: packagedAppImage,
  packageCommand: "pnpm --filter @tastik/desktop package",
  features: new URL("../../../apps/tastik/web/features.ts", import.meta.url),
  ensureElectron,
  build: (directory, server) => buildDesktop(directory, server ?? "development"),
  samples: import.meta.resolve("../../../apps/tastik/client/development/server.ts"),
  sandboxMode,
  handOverLink,
  commands: (browser, readRun) => {
    const command = browser.commandFor(readRun);
    return {
      inspect: command("inspect", 0, () => [
        "eval",
        `({
          url: location.href,
          language: document.documentElement.lang,
          title: document.title,
          heading: document.querySelector("h1")?.textContent ?? null,
          integrations: window.__tastik ? "local" : "posthog",
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        })`,
      ]),
      integrations: command("integrations", 0, () => [
        "eval",
        `({ analytics: window.__tastik?.analytics() ?? null, errors: window.__tastik?.errors() ?? null })`,
      ]),
    };
  },
};

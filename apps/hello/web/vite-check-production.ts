import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

function modulePath(relative: string) {
  return normalizePath(fileURLToPath(new URL(relative, import.meta.url)));
}

export function checkProductionBuild(): Plugin {
  let localClientRequested = false;
  let desktopDevelopment = false;
  return {
    name: "hello-check-production",
    apply: "build",
    configResolved(config) {
      desktopDevelopment = config.mode === "desktop-development";
      localClientRequested = config.env.VITE_HELLO_CLIENT === "local";
    },
    generateBundle(_options, bundle) {
      const paths = [
        "./src/integrations/platform/local.ts",
        "./src/integrations/platform/development.ts",
      ];
      if (!desktopDevelopment) paths.push("./src/integrations/analytics/local.ts");
      if (!localClientRequested) paths.push("../client/src/local.ts");

      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk") continue;
        for (const path of paths) {
          if ((output.modules[modulePath(path)]?.renderedLength ?? 0) > 0) {
            this.error(`The web build contains development code from ${path}.`);
          }
        }
      }
      this.info("Verified the web build excludes unrequested development integrations.");
    },
  };
}

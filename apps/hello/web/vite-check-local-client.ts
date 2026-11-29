import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const localClient = normalizePath(
  fileURLToPath(new URL("../client/src/local.ts", import.meta.url)),
);

export function excludeLocalClient(): Plugin {
  let realBuild = true;
  return {
    name: "hello-exclude-local-client",
    apply: "build",
    configResolved(config) {
      realBuild = config.env.VITE_HELLO_CLIENT !== "local";
    },
    generateBundle(_options, bundle) {
      if (!realBuild) return;
      for (const output of Object.values(bundle)) {
        if (output.type === "chunk" && (output.modules[localClient]?.renderedLength ?? 0) > 0) {
          this.error("The real web build contains code from @hello/client/local.");
        }
      }
      this.info("Verified the real web build excludes @hello/client/local.");
    },
  };
}

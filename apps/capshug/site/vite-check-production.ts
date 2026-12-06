import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const localModules = [
  new URL("./src/integrations/analytics/local.ts", import.meta.url),
  import.meta.resolve("@quintal/integrations/error-reporting/local"),
].map((url) => normalizePath(fileURLToPath(url)));

interface RenderedChunk {
  type: "chunk" | "asset";
  modules?: Record<string, { renderedLength: number }>;
}

export function localModulesIn(bundle: Record<string, RenderedChunk>): string[] {
  return localModules.filter((path) =>
    Object.values(bundle).some(
      (output) => output.type === "chunk" && (output.modules?.[path]?.renderedLength ?? 0) > 0,
    ),
  );
}

export function releaseProblem(env: Record<string, string | undefined>): string | undefined {
  if (env["PUBLIC_CAPSHUG_INTEGRATIONS"] === "local") return;
  if ((env["PUBLIC_POSTHOG_KEY"] ?? "").trim() !== "") return;
  return "Set PUBLIC_POSTHOG_KEY to build the site for release. Build with PUBLIC_CAPSHUG_INTEGRATIONS=local only to verify it locally.";
}

export function checkProductionBuild(): Plugin {
  let localRequested = false;
  return {
    name: "capshug-check-production",
    apply: "build",
    configResolved(config) {
      localRequested = config.env["PUBLIC_CAPSHUG_INTEGRATIONS"] === "local";
      const problem = releaseProblem(config.env);
      if (problem) throw new Error(problem);
    },
    generateBundle(_options, bundle) {
      if (localRequested) return;
      for (const path of localModulesIn(bundle as Record<string, RenderedChunk>)) {
        this.error(
          `The release build contains the local integration ${path}. Release builds send analytics and errors to PostHog.`,
        );
      }
    },
  };
}

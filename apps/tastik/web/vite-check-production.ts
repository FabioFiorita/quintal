import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const localIntegrations = [
  "./src/integrations/analytics/local.ts",
  "./src/integrations/error-reporting/local.ts",
  "./src/integrations/purchases/local.ts",
].map((relative) => normalizePath(fileURLToPath(new URL(relative, import.meta.url))));
const localClient = normalizePath(fileURLToPath(import.meta.resolve("@tastik/client/local")));

interface RenderedChunk {
  type: "chunk" | "asset";
  modules?: Record<string, { renderedLength: number }>;
}

function bundled(bundle: Record<string, RenderedChunk>, modules: string[]): string[] {
  return modules.filter((path) =>
    Object.values(bundle).some(
      (output) => output.type === "chunk" && (output.modules?.[path]?.renderedLength ?? 0) > 0,
    ),
  );
}

export function localModulesIn(
  bundle: Record<string, RenderedChunk>,
  env: Record<string, string | undefined>,
): string[] {
  return [
    ...(env["VITE_TASTIK_INTEGRATIONS"] === "local" ? [] : bundled(bundle, localIntegrations)),
    ...(env["VITE_TASTIK_API"] === "local" ? [] : bundled(bundle, [localClient])),
  ];
}

export function releaseProblem(env: Record<string, string | undefined>): string | undefined {
  if (env["VITE_TASTIK_INTEGRATIONS"] === "local") return;
  if ((env["VITE_POSTHOG_KEY"] ?? "").trim() === "") {
    return "Set VITE_POSTHOG_KEY to build the web app for release. Build with VITE_TASTIK_INTEGRATIONS=local only to verify it locally.";
  }
  if ((env["VITE_REVENUECAT_KEY"] ?? "").trim() === "") {
    return "Set VITE_REVENUECAT_KEY to build the web app for release; the paywall sells through RevenueCat. Build with VITE_TASTIK_INTEGRATIONS=local only to verify it locally.";
  }
}

export function checkProductionBuild(): Plugin {
  let env: Record<string, string | undefined> = {};
  return {
    name: "tastik-check-production",
    apply: "build",
    configResolved(config) {
      env = config.env;
      const problem = releaseProblem(config.env);
      if (problem) throw new Error(problem);
    },
    generateBundle(_options, bundle) {
      for (const path of localModulesIn(bundle as Record<string, RenderedChunk>, env)) {
        this.error(
          `The release build contains the local module ${path}. Release builds send analytics and errors to PostHog, sell through RevenueCat and keep lists on the server; build with VITE_TASTIK_INTEGRATIONS=local or VITE_TASTIK_API=local only to verify locally.`,
        );
      }
    },
  };
}

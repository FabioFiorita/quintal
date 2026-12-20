import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

interface RenderedChunk {
  type: "chunk" | "asset";
  modules?: Record<string, { renderedLength: number }>;
}

const sharedLocalModules = [
  import.meta.resolve("@quintal/integrations/analytics/local"),
  import.meta.resolve("@quintal/integrations/error-reporting/local"),
];

const pathOf = (module: string | URL) => normalizePath(fileURLToPath(module));

export function localModulesIn(
  bundle: Record<string, RenderedChunk>,
  localModules: readonly string[],
): string[] {
  return localModules.filter((path) =>
    Object.values(bundle).some(
      (output) => output.type === "chunk" && (output.modules?.[path]?.renderedLength ?? 0) > 0,
    ),
  );
}

export function releaseProblem(
  env: Record<string, string | undefined>,
  integrationsVariable: string,
): string | undefined {
  if (env[integrationsVariable] === "local") return;
  if ((env["PUBLIC_POSTHOG_KEY"] ?? "").trim() !== "") return;
  return `Set PUBLIC_POSTHOG_KEY to build the site for release. Build with ${integrationsVariable}=local only to verify it locally.`;
}

export function checkSiteProductionBuild({
  integrationsVariable,
  localModules = [],
}: {
  integrationsVariable: string;
  localModules?: readonly (string | URL)[];
}): Plugin {
  const refused = [...localModules, ...sharedLocalModules].map(pathOf);
  let localRequested = false;
  return {
    name: "check-site-production",
    apply: "build",
    configResolved(config) {
      localRequested = config.env[integrationsVariable] === "local";
      const problem = releaseProblem(config.env, integrationsVariable);
      if (problem) throw new Error(problem);
    },
    generateBundle(_options, bundle) {
      if (localRequested) return;
      for (const path of localModulesIn(bundle as Record<string, RenderedChunk>, refused)) {
        this.error(
          `The release build contains the local integration ${path}. Release builds send analytics and errors to PostHog.`,
        );
      }
    },
  };
}

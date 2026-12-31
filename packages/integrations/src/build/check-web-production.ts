import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";
import { localModulesIn, type RenderedChunk } from "./check-site-production.ts";

export type BuildEnv = Record<string, string | undefined>;
export type BuildFor = "production" | "development" | "verifying";

export interface WebBuild {
  readonly product: string;
  readonly localModules?: readonly string[];
  readonly sampleData?: readonly string[];
  readonly problem?: (env: BuildEnv, buildFor: BuildFor) => string | undefined;
}

const pathsOf = (modules: readonly string[] = []) =>
  modules.map((module) => normalizePath(fileURLToPath(module)));

const keptInPage = [
  import.meta.resolve("@quintal/integrations/analytics/local"),
  import.meta.resolve("@quintal/integrations/error-reporting/local"),
];
const postHog = [import.meta.resolve("@quintal/integrations/web/posthog")];

export const valueIn = (env: BuildEnv, name: string) => env[name]?.trim() || undefined;

const variablesOf = ({ product }: WebBuild) => ({
  integrations: `VITE_${product.toUpperCase()}_INTEGRATIONS`,
  samples: `VITE_${product.toUpperCase()}_SAMPLES`,
});

function buildForOf(build: WebBuild, env: BuildEnv): BuildFor | undefined {
  switch (valueIn(env, variablesOf(build).integrations)) {
    case undefined:
      return "production";
    case "development":
      return "development";
    case "local":
      return "verifying";
    default:
      return undefined;
  }
}

function refusedIn(build: WebBuild, env: BuildEnv) {
  switch (buildForOf(build, env)) {
    case "verifying":
      return [];
    case "development":
      return [...postHog, ...(build.localModules ?? [])];
    default:
      return [...keptInPage, ...(build.localModules ?? [])];
  }
}

export function misplacedModulesIn(
  build: WebBuild,
  bundle: Record<string, RenderedChunk>,
  env: BuildEnv,
): string[] {
  const samples = valueIn(env, variablesOf(build).samples) ? [] : (build.sampleData ?? []);
  return localModulesIn(bundle, pathsOf([...refusedIn(build, env), ...samples]));
}

export function webBuildProblem(build: WebBuild, env: BuildEnv): string | undefined {
  const { integrations } = variablesOf(build);
  const buildFor = buildForOf(build, env);
  const hasPostHogKey = valueIn(env, "VITE_POSTHOG_KEY") !== undefined;
  if (buildFor === undefined) {
    return `${integrations} takes local or development, not ${env[integrations]}. Leave it unset for a production build.`;
  }
  if (buildFor === "verifying") return;
  if (buildFor === "development" && hasPostHogKey) {
    return "Development builds send no analytics or error reports, so leave VITE_POSTHOG_KEY unset. To test the PostHog integration, build for production on purpose and delete the test events afterwards.";
  }
  if (buildFor === "production" && !hasPostHogKey) {
    return `Set VITE_POSTHOG_KEY to build the web app for production. Build with ${integrations}=development for the development server, or local only to verify it locally.`;
  }
  return build.problem?.(env, buildFor);
}

export function checkWebProductionBuild(build: WebBuild): Plugin {
  const { integrations, samples } = variablesOf(build);
  let env: BuildEnv = {};
  return {
    name: "check-web-production",
    apply: "build",
    configResolved(config) {
      env = config.env;
      const problem = webBuildProblem(build, env);
      if (problem) throw new Error(problem);
    },
    generateBundle(_options, bundle) {
      for (const path of misplacedModulesIn(build, bundle, env)) {
        this.error(
          `The build contains ${path}, which doesn't belong in it. Production builds send analytics and errors to PostHog, and development builds (${integrations}=development) keep them in the page. Build with ${integrations}=local or ${samples} only to verify locally.`,
        );
      }
    },
  };
}

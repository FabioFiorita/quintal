import { fileURLToPath } from "node:url";
import { normalizePath, type Plugin } from "vite";

const resolveAll = (relatives: string[]) =>
  relatives.map((relative) => normalizePath(fileURLToPath(new URL(relative, import.meta.url))));
const resolveEntries = (entries: string[]) =>
  entries.map((entry) => normalizePath(fileURLToPath(import.meta.resolve(entry))));
const analyticsAndErrorsInThePage = [
  ...resolveAll(["./src/integrations/analytics/local.ts"]),
  ...resolveEntries(["@quintal/integrations/error-reporting/local"]),
];
const localPurchases = resolveAll(["./src/integrations/purchases/local.ts"]);
const localSpeech = resolveEntries(["@quintal/integrations/speech/local"]);
const postHog = resolveEntries(["@quintal/integrations/web/posthog"]);
const localClients = resolveEntries(["@tastik/client/local", "@quintal/auth/client/local"]);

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

const integrationsIn = (env: Record<string, string | undefined>) =>
  env["VITE_TASTIK_INTEGRATIONS"]?.trim() || undefined;

function refusedIntegrations(env: Record<string, string | undefined>): string[] {
  switch (integrationsIn(env)) {
    case "local":
      return [];
    case "development":
      return [...postHog, ...localPurchases, ...localSpeech];
    default:
      return [...analyticsAndErrorsInThePage, ...localPurchases, ...localSpeech];
  }
}

export function misplacedModulesIn(
  bundle: Record<string, RenderedChunk>,
  env: Record<string, string | undefined>,
): string[] {
  return [
    ...bundled(bundle, refusedIntegrations(env)),
    ...(env["VITE_TASTIK_API"] === "local" ? [] : bundled(bundle, localClients)),
  ];
}

export function releaseProblem(env: Record<string, string | undefined>): string | undefined {
  const integrations = integrationsIn(env);
  if (integrations === "local") return;
  const hasPostHogKey = (env["VITE_POSTHOG_KEY"] ?? "").trim() !== "";
  if (integrations === "development" && hasPostHogKey) {
    return "Development builds send no analytics or error reports, so leave VITE_POSTHOG_KEY unset. To test the PostHog integration, build for production on purpose (pnpm build:production) and delete the test events afterwards.";
  }
  if (integrations !== undefined && integrations !== "development") {
    return `VITE_TASTIK_INTEGRATIONS takes local or development, not ${integrations}. Leave it unset for a production build.`;
  }
  if (integrations === undefined && !hasPostHogKey) {
    return "Set VITE_POSTHOG_KEY to build the web app for production. Build with VITE_TASTIK_INTEGRATIONS=development for the development server, or local only to verify it locally.";
  }
  if ((env["VITE_REVENUECAT_KEY"] ?? "").trim() === "") {
    return "Set VITE_REVENUECAT_KEY to build the web app for a server; the paywall sells through RevenueCat. Build with VITE_TASTIK_INTEGRATIONS=local only to verify it locally.";
  }
  if (integrations === undefined && (env["VITE_REVENUECAT_PREVIEW_OFFERING"] ?? "").trim() !== "") {
    return "Production builds show RevenueCat's current offering, so leave VITE_REVENUECAT_PREVIEW_OFFERING unset. Look at a new paywall in a development build, then make its offering current in RevenueCat.";
  }
  if (integrations === undefined && (env["VITE_REVENUECAT_KEY"] ?? "").trim().startsWith("test_")) {
    return "Production builds sell to real people, so VITE_REVENUECAT_KEY takes RevenueCat's Web Billing public key (rcb_), not a Test Store key (test_). Build with VITE_TASTIK_INTEGRATIONS=development to sell through the Test Store.";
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
      for (const path of misplacedModulesIn(bundle as Record<string, RenderedChunk>, env)) {
        this.error(
          `The build contains ${path}, which doesn't belong in it. Production builds send analytics and errors to PostHog, development builds (VITE_TASTIK_INTEGRATIONS=development) keep them in the page, and both sell through RevenueCat, dictate with the browser's speech recognition and keep lists on the server; build with VITE_TASTIK_INTEGRATIONS=local or VITE_TASTIK_API=local only to verify locally.`,
        );
      }
    },
  };
}

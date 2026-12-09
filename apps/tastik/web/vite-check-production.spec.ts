import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { misplacedModulesIn, releaseProblem } from "./vite-check-production.ts";

const integration = (path: string) =>
  fileURLToPath(new URL(`./src/integrations/${path}`, import.meta.url));
const localAnalytics = integration("analytics/local.ts");
const localErrors = fileURLToPath(
  import.meta.resolve("@quintal/integrations/error-reporting/local"),
);
const localPurchases = integration("purchases/local.ts");
const postHog = fileURLToPath(import.meta.resolve("@quintal/integrations/web/posthog"));
const localClient = fileURLToPath(import.meta.resolve("@tastik/client/local"));
const localAccount = fileURLToPath(import.meta.resolve("@quintal/auth/client/local"));
const localSpeech = fileURLToPath(import.meta.resolve("@quintal/integrations/speech/local"));

function chunk(...modules: string[]) {
  return {
    "index.js": {
      type: "chunk" as const,
      modules: Object.fromEntries(modules.map((path) => [path, { renderedLength: 900 }])),
    },
    "index.css": { type: "asset" as const },
  };
}

describe("the release build check", () => {
  it("refuses a production build without a PostHog key", () => {
    expect(releaseProblem({})).toContain("Set VITE_POSTHOG_KEY");
    expect(releaseProblem({ VITE_POSTHOG_KEY: "  " })).toContain("Set VITE_POSTHOG_KEY");
    expect(
      releaseProblem({ VITE_TASTIK_INTEGRATIONS: "", VITE_REVENUECAT_KEY: "test_key" }),
    ).toContain("Set VITE_POSTHOG_KEY");
    expect(releaseProblem({ VITE_POSTHOG_KEY: "phc_real" })).toContain("Set VITE_REVENUECAT_KEY");
    expect(
      releaseProblem({ VITE_POSTHOG_KEY: "phc_real", VITE_REVENUECAT_KEY: "rcb_key" }),
    ).toBeUndefined();
    expect(releaseProblem({ VITE_TASTIK_INTEGRATIONS: "local" })).toBeUndefined();
  });

  it("refuses a production build that sells through RevenueCat's Test Store", () => {
    expect(
      releaseProblem({ VITE_POSTHOG_KEY: "phc_real", VITE_REVENUECAT_KEY: " test_key" }),
    ).toContain("not a Test Store key (test_)");
  });

  it("refuses a production build that shows a RevenueCat offering that isn't current", () => {
    const production = { VITE_POSTHOG_KEY: "phc_real", VITE_REVENUECAT_KEY: "rcb_key" };
    expect(
      releaseProblem({ ...production, VITE_REVENUECAT_PREVIEW_OFFERING: "paywall_a_preview" }),
    ).toContain("Production builds show RevenueCat's current offering");
    expect(
      releaseProblem({ ...production, VITE_REVENUECAT_PREVIEW_OFFERING: " " }),
    ).toBeUndefined();
    expect(
      releaseProblem({
        VITE_TASTIK_INTEGRATIONS: "development",
        VITE_REVENUECAT_KEY: "test_key",
        VITE_REVENUECAT_PREVIEW_OFFERING: "paywall_a_preview",
      }),
    ).toBeUndefined();
  });

  it("builds web and desktop for production with RevenueCat's Web Billing key", () => {
    const script = (path: string, name: string) =>
      (
        JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as {
          scripts: Record<string, string>;
        }
      ).scripts[name];
    for (const production of [
      script("./package.json", "build:production"),
      script("../desktop/package.json", "package:production"),
    ]) {
      expect(production).toMatch(/ VITE_REVENUECAT_KEY=rcb_\w+ /);
    }
  });

  it("refuses a PostHog key in a development build and still needs RevenueCat", () => {
    expect(
      releaseProblem({
        VITE_TASTIK_INTEGRATIONS: "development",
        VITE_POSTHOG_KEY: "phc_real",
        VITE_REVENUECAT_KEY: "test_key",
      }),
    ).toContain("Development builds send no analytics");
    expect(releaseProblem({ VITE_TASTIK_INTEGRATIONS: "development" })).toContain(
      "Set VITE_REVENUECAT_KEY",
    );
    expect(
      releaseProblem({ VITE_TASTIK_INTEGRATIONS: "development", VITE_REVENUECAT_KEY: "test_key" }),
    ).toBeUndefined();
  });

  it("refuses a build target it doesn't know", () => {
    expect(
      releaseProblem({
        VITE_TASTIK_INTEGRATIONS: "posthog",
        VITE_POSTHOG_KEY: "phc_real",
        VITE_REVENUECAT_KEY: "test_key",
      }),
    ).toContain("takes local or development, not posthog");
  });

  it("finds a local integration that made it into a production bundle", () => {
    expect(misplacedModulesIn(chunk(localAnalytics, postHog), {})).toEqual([localAnalytics]);
    expect(misplacedModulesIn(chunk(localErrors, postHog), {})).toEqual([localErrors]);
    expect(
      misplacedModulesIn(chunk(localAnalytics), { VITE_TASTIK_INTEGRATIONS: "local" }),
    ).toEqual([]);
  });

  it("finds PostHog or the local purchases in a development bundle", () => {
    const development = { VITE_TASTIK_INTEGRATIONS: "development" };
    expect(misplacedModulesIn(chunk(localAnalytics, localErrors), development)).toEqual([]);
    expect(misplacedModulesIn(chunk(localAnalytics, postHog), development)).toEqual([postHog]);
    expect(misplacedModulesIn(chunk(localPurchases), development)).toEqual([localPurchases]);
  });

  it("finds the scripted speech recognizer in a production or development bundle", () => {
    expect(misplacedModulesIn(chunk(localSpeech), {})).toEqual([localSpeech]);
    expect(
      misplacedModulesIn(chunk(localSpeech), { VITE_TASTIK_INTEGRATIONS: "development" }),
    ).toEqual([localSpeech]);
    expect(misplacedModulesIn(chunk(localSpeech), { VITE_TASTIK_INTEGRATIONS: "local" })).toEqual(
      [],
    );
  });

  it("passes a bundle where the local integration was left out", () => {
    const bundle = {
      "index.js": {
        type: "chunk" as const,
        modules: {
          [localAnalytics]: { renderedLength: 0 },
          [postHog]: { renderedLength: 900 },
        },
      },
    };
    expect(misplacedModulesIn(bundle, {})).toEqual([]);
  });

  it("finds the in-memory client in a release bundle unless it was asked for", () => {
    expect(misplacedModulesIn(chunk(localClient), {})).toEqual([localClient]);
    expect(misplacedModulesIn(chunk(localClient), { VITE_TASTIK_API: "local" })).toEqual([]);
    expect(misplacedModulesIn(chunk(localAccount), {})).toEqual([localAccount]);
  });
});

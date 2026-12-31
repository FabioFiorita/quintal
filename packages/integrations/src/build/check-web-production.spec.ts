import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { misplacedModulesIn, webBuildProblem, type WebBuild } from "./check-web-production.ts";

const own = "file:///web/src/integrations/purchases/local.ts";
const samples = "file:///client/src/sandbox.ts";
const pathOf = (module: string) => fileURLToPath(new URL(module, import.meta.url));
const localAnalytics = pathOf("../analytics/local.ts");
const localErrors = pathOf("../error-reporting/local.ts");
const postHog = pathOf("../web/posthog.ts");

const build: WebBuild = {
  product: "Notes",
  localModules: [own],
  sampleData: [samples],
  problem: (env, buildFor) =>
    env["VITE_PRICE_KEY"] ? undefined : `Set VITE_PRICE_KEY for ${buildFor}.`,
};
const production = { VITE_POSTHOG_KEY: "phc_real", VITE_PRICE_KEY: "price" };
const development = { VITE_NOTES_INTEGRATIONS: "development", VITE_PRICE_KEY: "price" };
const verifying = { VITE_NOTES_INTEGRATIONS: "local" };

const bundled = (paths: string[], renderedLength = 900) => ({
  "index.js": {
    type: "chunk" as const,
    modules: Object.fromEntries(paths.map((path) => [path, { renderedLength }])),
  },
  "index.css": { type: "asset" as const },
});

describe("the web build check", () => {
  it("asks for the keys of the build it is", () => {
    expect(webBuildProblem(build, {})).toContain("Set VITE_POSTHOG_KEY");
    expect(webBuildProblem(build, { VITE_POSTHOG_KEY: "  " })).toContain("Set VITE_POSTHOG_KEY");
    expect(webBuildProblem(build, { VITE_POSTHOG_KEY: "phc_real" })).toContain("for production");
    expect(webBuildProblem(build, { ...development, VITE_PRICE_KEY: "" })).toContain(
      "for development",
    );
    for (const ready of [production, development, verifying]) {
      expect(webBuildProblem(build, ready)).toBeUndefined();
    }
  });

  it("refuses a PostHog key in a development build, and a build it doesn't know", () => {
    expect(webBuildProblem(build, { ...development, VITE_POSTHOG_KEY: "phc_real" })).toContain(
      "leave VITE_POSTHOG_KEY unset",
    );
    expect(webBuildProblem(build, { ...production, VITE_NOTES_INTEGRATIONS: "posthog" })).toContain(
      "takes local or development, not posthog",
    );
  });

  it("finds what doesn't belong in each build", () => {
    const everything = bundled([
      localAnalytics,
      localErrors,
      postHog,
      pathOf(own),
      pathOf(samples),
    ]);
    expect(misplacedModulesIn(build, everything, production)).toEqual([
      localAnalytics,
      localErrors,
      pathOf(own),
      pathOf(samples),
    ]);
    expect(misplacedModulesIn(build, everything, development)).toEqual([
      postHog,
      pathOf(own),
      pathOf(samples),
    ]);
    expect(
      misplacedModulesIn(build, everything, { ...verifying, VITE_NOTES_SAMPLES: "y" }),
    ).toEqual([]);
    expect(misplacedModulesIn(build, bundled([localAnalytics], 0), production)).toEqual([]);
  });
});

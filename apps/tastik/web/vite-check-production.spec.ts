import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localModulesIn, releaseProblem } from "./vite-check-production.ts";

const local = fileURLToPath(new URL("./src/integrations/analytics/local.ts", import.meta.url));
const posthog = fileURLToPath(new URL("./src/integrations/analytics/posthog.ts", import.meta.url));
const localClient = fileURLToPath(import.meta.resolve("@tastik/client/local"));

describe("the release build check", () => {
  it("refuses a release build without a PostHog key", () => {
    expect(releaseProblem({})).toContain("Set VITE_POSTHOG_KEY");
    expect(releaseProblem({ VITE_POSTHOG_KEY: "  " })).toContain("Set VITE_POSTHOG_KEY");
    expect(releaseProblem({ VITE_POSTHOG_KEY: "phc_real" })).toContain("Set VITE_REVENUECAT_KEY");
    expect(
      releaseProblem({ VITE_POSTHOG_KEY: "phc_real", VITE_REVENUECAT_KEY: "test_key" }),
    ).toBeUndefined();
    expect(releaseProblem({ VITE_TASTIK_INTEGRATIONS: "local" })).toBeUndefined();
  });

  it("finds a local integration that made it into the bundle", () => {
    const bundle = {
      "index.js": {
        type: "chunk" as const,
        modules: { [local]: { renderedLength: 120 }, [posthog]: { renderedLength: 900 } },
      },
      "index.css": { type: "asset" as const },
    };
    expect(localModulesIn(bundle, {})).toEqual([local]);
    expect(localModulesIn(bundle, { VITE_TASTIK_INTEGRATIONS: "local" })).toEqual([]);
  });

  it("passes a bundle where the local integration was left out", () => {
    const bundle = {
      "index.js": {
        type: "chunk" as const,
        modules: { [local]: { renderedLength: 0 }, [posthog]: { renderedLength: 900 } },
      },
    };
    expect(localModulesIn(bundle, {})).toEqual([]);
  });

  it("finds the in-memory client in a release bundle unless it was asked for", () => {
    const bundle = {
      "client.js": { type: "chunk" as const, modules: { [localClient]: { renderedLength: 4000 } } },
    };
    expect(localModulesIn(bundle, {})).toEqual([localClient]);
    expect(localModulesIn(bundle, { VITE_TASTIK_API: "local" })).toEqual([]);
  });
});

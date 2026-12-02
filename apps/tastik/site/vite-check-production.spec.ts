import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localModulesIn, releaseProblem } from "./vite-check-production.ts";

const local = fileURLToPath(new URL("./src/integrations/analytics/local.ts", import.meta.url));
const posthog = fileURLToPath(new URL("./src/integrations/analytics/posthog.ts", import.meta.url));

describe("the release build check", () => {
  it("refuses a release build without a PostHog key", () => {
    expect(releaseProblem({})).toContain("Set PUBLIC_POSTHOG_KEY");
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "  " })).toContain("Set PUBLIC_POSTHOG_KEY");
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "phc_real" })).toBeUndefined();
    expect(releaseProblem({ PUBLIC_TASTIK_INTEGRATIONS: "local" })).toBeUndefined();
  });

  it("finds a local integration that made it into the bundle", () => {
    const bundle = {
      "island.js": {
        type: "chunk" as const,
        modules: { [local]: { renderedLength: 120 }, [posthog]: { renderedLength: 900 } },
      },
      "site.css": { type: "asset" as const },
    };
    expect(localModulesIn(bundle)).toEqual([local]);
  });

  it("passes a bundle where the local integration was left out", () => {
    const bundle = {
      "island.js": {
        type: "chunk" as const,
        modules: { [local]: { renderedLength: 0 }, [posthog]: { renderedLength: 900 } },
      },
    };
    expect(localModulesIn(bundle)).toEqual([]);
  });
});

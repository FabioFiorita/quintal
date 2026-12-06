import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localModulesIn, releaseProblem } from "./vite-check-production.ts";

const local = fileURLToPath(new URL("./src/integrations/analytics/local.ts", import.meta.url));
const localErrors = fileURLToPath(
  import.meta.resolve("@quintal/integrations/error-reporting/local"),
);
const posthog = fileURLToPath(new URL("./src/integrations/analytics/posthog.ts", import.meta.url));

describe("the release build check", () => {
  it("refuses a release build without a PostHog key", () => {
    expect(releaseProblem({})).toContain("Set PUBLIC_POSTHOG_KEY");
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "  " })).toContain("Set PUBLIC_POSTHOG_KEY");
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "phc_real" })).toBeUndefined();
    expect(releaseProblem({ PUBLIC_CAPSHUG_INTEGRATIONS: "local" })).toBeUndefined();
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

  it("finds the shared local error reporting in the bundle", () => {
    const bundle = {
      "island.js": {
        type: "chunk" as const,
        modules: { [localErrors]: { renderedLength: 120 }, [posthog]: { renderedLength: 900 } },
      },
    };
    expect(localModulesIn(bundle)).toEqual([localErrors]);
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

  it("deploys a build with the PostHog integrations, whatever a local .env file says", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("./package.json", import.meta.url), "utf8"),
    ) as {
      scripts: Record<string, string>;
    };
    expect(manifest.scripts["deploy"]).toMatch(
      /^PUBLIC_CAPSHUG_INTEGRATIONS=posthog .*pnpm build && wrangler deploy$/,
    );
  });
});

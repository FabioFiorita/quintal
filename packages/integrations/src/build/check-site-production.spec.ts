import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localModulesIn, releaseProblem } from "./check-site-production.ts";

const local = "/site/src/integrations/analytics/local.ts";
const localErrors = fileURLToPath(new URL("../error-reporting/local.ts", import.meta.url));
const posthog = fileURLToPath(new URL("../web/posthog.ts", import.meta.url));
const variable = "PUBLIC_EXAMPLE_INTEGRATIONS";

const island = (modules: Record<string, number>) => ({
  "island.js": {
    type: "chunk" as const,
    modules: Object.fromEntries(
      Object.entries(modules).map(([path, renderedLength]) => [path, { renderedLength }]),
    ),
  },
  "site.css": { type: "asset" as const },
});

describe("a site's release build check", () => {
  it("refuses a release build without a PostHog key", () => {
    expect(releaseProblem({}, variable)).toContain("Set PUBLIC_POSTHOG_KEY");
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "  " }, variable)).toContain(
      `Build with ${variable}=local`,
    );
    expect(releaseProblem({ PUBLIC_POSTHOG_KEY: "phc_real" }, variable)).toBeUndefined();
    expect(releaseProblem({ [variable]: "local" }, variable)).toBeUndefined();
  });

  it("finds a local integration, the site's own or the shared error reporting, in the bundle", () => {
    expect(
      localModulesIn(island({ [local]: 120, [localErrors]: 80, [posthog]: 900 }), [
        local,
        localErrors,
      ]),
    ).toEqual([local, localErrors]);
  });

  it("passes a bundle where the local integrations were left out", () => {
    expect(localModulesIn(island({ [local]: 0, [posthog]: 900 }), [local, localErrors])).toEqual(
      [],
    );
  });
});

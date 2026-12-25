import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localModulesIn } from "./check-site-production.ts";

const local = "/site/src/integrations/analytics/local.ts";
const localErrors = fileURLToPath(new URL("../error-reporting/local.ts", import.meta.url));
const posthog = fileURLToPath(new URL("../web/posthog.ts", import.meta.url));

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
  it("finds a local integration, the site's own or the shared error reporting, in the bundle", () => {
    expect(
      localModulesIn(island({ [local]: 120, [localErrors]: 80, [posthog]: 900 }), [
        local,
        localErrors,
      ]),
    ).toEqual([local, localErrors]);
  });
});

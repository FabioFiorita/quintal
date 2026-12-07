import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("deploys a build with the PostHog integrations, whatever a local .env file says", () => {
  const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
    scripts: Record<string, string>;
  };
  expect(manifest.scripts["deploy"]).toMatch(
    /^PUBLIC_CAPSHUG_INTEGRATIONS=posthog .*pnpm build && node \.\.\/\.\.\/\.\.\/tooling\/release\/deploy\.ts site --app capshug$/,
  );
});

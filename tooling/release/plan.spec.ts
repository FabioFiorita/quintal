import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { releaseTarget, type Trigger } from "./plan.ts";

const versions = { tastik: "5.0.1", capshug: "6.0.0" };
const target = (trigger: Partial<Trigger>) =>
  releaseTarget(
    { event: "push", refType: "tag", refName: "", product: "", ...trigger },
    (product) => versions[product],
  );

test("a product tag releases the version it names to production", () => {
  expect(target({ refName: "tastik-v5.0.1" })).toEqual({
    product: "tastik",
    version: "5.0.1",
    environment: "production",
    tag: "tastik-v5.0.1",
  });
});

test("refuses a tag that doesn't match the version the code carries, or isn't a release tag", () => {
  expect(() => target({ refName: "tastik-v5.0.2" })).toThrow(
    "apps/tastik/contracts/src/app-version.json says 5.0.1",
  );
  expect(() => target({ refName: "hello-reference" })).toThrow("isn't a release tag");
  expect(() => target({ refName: "capshug-v6.0" })).toThrow("isn't a release tag");
});

test("starting it by hand from main rehearses the product's next release against development", () => {
  expect(
    target({ event: "workflow_dispatch", refType: "branch", refName: "main", product: "capshug" }),
  ).toEqual({
    product: "capshug",
    version: "6.0.0",
    environment: "development",
    tag: "capshug-v6.0.0",
  });
  expect(() =>
    target({ event: "workflow_dispatch", refType: "branch", refName: "feat/x", product: "tastik" }),
  ).toThrow("A rehearsal runs from main");
  expect(() => target({ event: "pull_request", refType: "branch", refName: "main" })).toThrow(
    "not from pull_request",
  );
});

test("plan.ts loads with nothing installed, because the plan job runs it without pnpm install", () => {
  // Node resolves plan.ts's real import graph; every specifier that isn't node: or a file is a package.
  const script = `
    import { registerHooks } from "node:module";
    const packages = [];
    registerHooks({
      resolve(specifier, context, next) {
        if (!/^(node:|\\.|\\/|file:)/.test(specifier)) packages.push(specifier);
        return next(specifier, context);
      },
    });
    await import(${JSON.stringify(new URL("plan.ts", import.meta.url).href)});
    console.log(JSON.stringify(packages));`;
  const result = spawnSync(process.execPath, ["--input-type=module", "--eval", script], {
    encoding: "utf8",
  });
  expect(result.status, result.stderr).toBe(0);
  expect(
    JSON.parse(result.stdout),
    "The release workflow's plan job runs `node tooling/release/plan.ts` without installing packages, so it stays fast and sees no secrets. Import only node: modules on its path, and put what it shares with deploy.ts in products.ts.",
  ).toEqual([]);
});

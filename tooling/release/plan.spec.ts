import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { releaseTarget, type Trigger } from "./plan.ts";

const versions = { tastik: "5.0.1", capshug: "6.0.0" };
const target = (trigger: Partial<Trigger>) =>
  releaseTarget(
    {
      event: "workflow_dispatch",
      refType: "branch",
      refName: "main",
      product: "tastik",
      environment: "development",
      macBuild: false,
      rehearseRollback: false,
      ...trigger,
    },
    (product) => versions[product],
  );

test.each(["tastik", "capshug"] as const)(
  "deploys %s from main without a version bump",
  (product) => {
    for (const environment of ["development", "production"])
      expect(target({ product, environment })).toEqual({
        product,
        environment,
        version: versions[product],
      });
  },
);

test("refuses automatic runs, other refs, invalid targets and production rollback drills", () => {
  expect(() => target({ event: "push", refType: "tag", refName: "tastik-v5.0.1" })).toThrow(
    "manually",
  );
  expect(() => target({ refName: "feat/x" })).toThrow("main");
  expect(() => target({ refType: "tag", refName: "tastik-v5.0.1" })).toThrow("main");
  expect(() => target({ product: "other" })).toThrow("Choose");
  expect(() => target({ environment: "" })).toThrow("Choose");
  expect(() => target({ environment: "production", rehearseRollback: true })).toThrow(
    "only in development",
  );
  expect(target({ rehearseRollback: true }).environment).toBe("development");
});

test("builds Tastik on demand from main or on its exact Mac release tag", () => {
  const mac = { macBuild: true, environment: "production" };
  expect(target(mac).version).toBe("5.0.1");
  expect(() => target({ ...mac, event: "push" })).toThrow("manually");
  expect(target({ ...mac, refType: "tag", refName: "tastik-v5.0.1" }).version).toBe("5.0.1");
  expect(target({ ...mac, event: "push", refType: "tag", refName: "tastik-v5.0.1" }).version).toBe(
    "5.0.1",
  );
  expect(
    target({ ...mac, event: "push", refType: "tag", refName: "tastik-v5.0.1-beta.2" }).version,
  ).toBe("5.0.1-beta.2");
  expect(() => target({ ...mac, refType: "tag", refName: "tastik-v5.0.2" })).toThrow("must match");
  const tag = (version: string) =>
    target({ ...mac, refType: "tag", refName: `tastik-v${version}` });
  expect(tag("5.0.1-beta.12").version).toBe("5.0.1-beta.12");
  for (const name of ["5.0.2-beta.1", "5.0.1-beta.0", "5.0.1-beta.01", "5.0.1-rc.1"]) {
    expect(() => tag(name)).toThrow("must match");
  }
  expect(() => target({ ...mac, product: "capshug" })).toThrow("Only Tastik");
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

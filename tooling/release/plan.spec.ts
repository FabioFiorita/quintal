import { expect, test } from "vitest";
import { releaseTarget, type Trigger } from "./plan.ts";

const versions = { tastik: "5.0.1", capshug: "6.0.0", porcelain: "0.1.0" };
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

test("deploys tastik from main without a version bump", () => {
  for (const environment of ["development", "production"])
    expect(target({ product: "tastik", environment })).toEqual({
      product: "tastik",
      environment,
      version: versions["tastik"],
    });
});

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
  expect(() => target({ ...mac, product: "capshug" })).toThrow("Choose tastik or porcelain");
});

test("a pushed tag names its product, and a Mac app isn't a server to deploy", () => {
  const mac = { macBuild: true, environment: "production", product: "porcelain" };
  expect(target(mac)).toMatchObject({ product: "porcelain", version: "0.1.0" });
  const pushed = { ...mac, product: "", event: "push", refType: "tag" };
  expect(target({ ...pushed, refName: "porcelain-v0.1.0-beta.1" })).toMatchObject({
    product: "porcelain",
    version: "0.1.0-beta.1",
  });
  expect(() => target({ ...pushed, refName: "porcelain-v5.0.1" })).toThrow("must match");
  expect(() => target({ ...mac, macBuild: false })).toThrow("Choose tastik or capshug");
});

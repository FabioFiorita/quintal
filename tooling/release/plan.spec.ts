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

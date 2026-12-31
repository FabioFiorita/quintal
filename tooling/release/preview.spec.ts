import semver from "semver";
import { expect, test } from "vitest";
import { previewProducts, previewVersion } from "./preview.ts";

test("a later Preview Mac app always has a higher version", () => {
  const made = ["2026-12-31T08:05:00Z", "2026-12-31T23:59:00Z", "2027-01-01T00:07:00Z"];
  const versions = made.map((time) => previewVersion(new Date(time)));
  expect(versions).toEqual(["2026.1231.805", "2026.1231.2359", "2027.101.7"]);
  expect(semver.sort([...versions])).toEqual(versions);
});

test("updates the products that changed, or the one asked for", () => {
  expect(previewProducts("all", (product) => product !== "capshug")).toEqual([
    "tastik",
    "porcelain",
  ]);
  expect(previewProducts("capshug", () => false)).toEqual(["capshug"]);
  expect(() => previewProducts("other", () => true)).toThrow("Choose all, tastik");
});

import { expect, test } from "vitest";
import { nextBuild, storeVersionProblems } from "./store-version.ts";

const released = { version: "5.0.0", state: "READY_FOR_DISTRIBUTION" };
const older = { version: "4.0.0", state: "READY_FOR_DISTRIBUTION" };

test.each([
  "PREPARE_FOR_SUBMISSION",
  "WAITING_FOR_REVIEW",
  "IN_REVIEW",
  "REJECTED",
  "METADATA_REJECTED",
  "DEVELOPER_REJECTED",
])("a version in %s keeps its number", (state) => {
  expect(nextBuild("5.0.1", [{ version: "5.0.1", state }, released])).toEqual({ kind: "same" });
});

test("a version Apple hasn't heard of yet is built as it is", () => {
  expect(nextBuild("6.0.0", [released, older])).toEqual({ kind: "same" });
});

test("a version on the App Store moves to the next one, also when ours is behind", () => {
  const next = { kind: "bump", version: "5.0.1", live: "5.0.0" };
  expect(nextBuild("5.0.0", [older, released])).toEqual(next);
  expect(nextBuild("4.0.0", [older, released])).toEqual(next);
  expect(nextBuild("3.0", [{ version: "3.0", state: "READY_FOR_SALE" }])).toMatchObject({
    version: "3.0.1",
  });
});

test.each(["PENDING_DEVELOPER_RELEASE", "PROCESSING_FOR_DISTRIBUTION", "unknown"])(
  "a version in %s stops the build, whether or not our number moved to it",
  (state) => {
    const store = [{ version: "5.0.1", state }, released];
    expect(nextBuild("5.0.1", store)).toEqual({ kind: "stop", state });
    expect(nextBuild("5.0.0", store)).toEqual({ kind: "stop", state });
    expect(storeVersionProblems("tastik", "5.0.1", store)[0]).toContain("Ask the owner");
  },
);

test("the problem names the version to move to", () => {
  expect(storeVersionProblems("tastik", "5.0.0", [released])[0]).toContain("which sets 5.0.1");
  expect(storeVersionProblems("tastik", "5.0.1", [released])).toEqual([]);
});

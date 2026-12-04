import { expect, test } from "vitest";
import { releaseProblems } from "./phone-release.ts";

const tastik = {
  includes: ["client/src/features/lists/adapters/http.ts"],
  excludes: ["client/src/features/lists/adapters/local.ts"],
};

test("passes a release bundle with the server client and no local adapter", () => {
  expect(
    releaseProblems(["../../apps/tastik/client/src/features/lists/adapters/http.ts"], tastik),
  ).toEqual([]);
});

test("names a missing server client and a bundled local adapter", () => {
  expect(
    releaseProblems(["../../apps/tastik/client/src/features/lists/adapters/local.ts"], tastik),
  ).toEqual([
    "The Android release bundle is missing client/src/features/lists/adapters/http.ts.",
    "The Android release bundle includes development code from client/src/features/lists/adapters/local.ts.",
  ]);
});

import { expect, test } from "vitest";
import { releaseProblems } from "./phone-release.ts";

const capshug = {
  includes: ["client/src/features/account/adapters/http.ts"],
  excludes: ["client/src/features/account/adapters/local.ts"],
};

test("passes a release bundle with the server client and no local adapter", () => {
  expect(
    releaseProblems(["../../apps/capshug/client/src/features/account/adapters/http.ts"], capshug),
  ).toEqual([]);
});

test("names a missing server client and a bundled local adapter", () => {
  expect(
    releaseProblems(["../../apps/capshug/client/src/features/account/adapters/local.ts"], capshug),
  ).toEqual([
    "The Android release bundle is missing client/src/features/account/adapters/http.ts.",
    "The Android release bundle includes development code from client/src/features/account/adapters/local.ts.",
  ]);
});

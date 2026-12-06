import { expect, test } from "vitest";
import { releaseProblems, unknownExcludes } from "./phone-release.ts";

const tastik = {
  includes: ["client/src/features/lists/adapters/http.ts"],
  excludes: ["client/src/features/lists/adapters/local.ts"],
};

test("passes a release bundle with the server client and no local adapter", () => {
  expect(
    releaseProblems(
      ["../../apps/tastik/client/src/features/lists/adapters/http.ts"],
      tastik,
      "iOS",
    ),
  ).toEqual([]);
});

test("names a missing server client and a bundled local adapter for the platform", () => {
  expect(
    releaseProblems(
      ["../../apps/tastik/client/src/features/lists/adapters/local.ts"],
      tastik,
      "iOS",
    ),
  ).toEqual([
    "The iOS release bundle is missing client/src/features/lists/adapters/http.ts.",
    "The iOS release bundle includes development code from client/src/features/lists/adapters/local.ts.",
  ]);
});

test("refuses a platform whose export left nothing to check", () => {
  expect(releaseProblems([], tastik, "iOS")).toEqual([
    "The iOS export wrote no source map to check.",
  ]);
});

test("refuses an excluded path that matches no file, so a wrong extension can't switch a guard off", () => {
  const files = [
    "apps/tastik/mobile/src/integrations/purchases/local.tsx",
    "packages/integrations/src/mobile/local.ts",
  ];
  expect(
    unknownExcludes(
      ["mobile/src/integrations/purchases/local.ts", "integrations/src/mobile/local.ts"],
      files,
    ),
  ).toEqual([
    "The release check excludes mobile/src/integrations/purchases/local.ts, but no file in this product or packages/ ends with it, so it guards nothing. Name the file as it is on disk, extension included.",
  ]);
  expect(unknownExcludes(["mobile/src/integrations/purchases/local.tsx"], files)).toEqual([]);
});

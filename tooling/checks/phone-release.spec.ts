import { expect, test } from "vitest";
import {
  appleTargetSources,
  fingerprintProblems,
  podPaths,
  releaseProblems,
  unhashedNativeSources,
  unknownExcludes,
} from "./phone-release.ts";

const tastik = {
  includes: ["client/src/features/lists/adapters/http.ts"],
  excludes: ["client/src/features/lists/adapters/local.ts"],
};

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

test("refuses an excluded path that matches no file, so a wrong extension can't switch a guard off", () => {
  const files = [
    "apps/tastik/mobile/src/integrations/purchases/local.tsx",
    "packages/integrations/src/analytics/local.ts",
  ];
  expect(
    unknownExcludes(
      ["mobile/src/integrations/purchases/local.ts", "integrations/src/analytics/local.ts"],
      files,
    ),
  ).toEqual([
    "The release check excludes mobile/src/integrations/purchases/local.ts, but no file in this product or packages/ ends with it, so it guards nothing. Name the file as it is on disk, extension included.",
  ]);
  expect(unknownExcludes(["mobile/src/integrations/purchases/local.tsx"], files)).toEqual([]);
});

const expoConfig = { type: "contents", id: "expoConfig", reasons: ["expoConfig"] };
const loaded = (filePath: string) => ({ type: "file", filePath, reasons: ["expoConfigPlugins"] });

test("names each file the app config loads that ordinary work changes, so an update still reaches store builds", () => {
  const [problem, ...rest] = fingerprintProblems(
    [expoConfig, loaded("../contracts/src/index.ts"), loaded("src/ui/font.ts")],
    "apps/tastik/mobile",
  );
  expect(rest).toEqual([]);
  expect(problem).toMatch(
    /^apps\/tastik\/mobile\/app\.config\.ts loads files that change with ordinary work:\n {2}- apps\/tastik\/contracts\/src\/index\.ts\n {2}- apps\/tastik\/mobile\/src\/ui\/font\.ts\nExpo's fingerprint hashes every file/,
  );
});

test("fails when Expo couldn't load the app config, instead of passing on an empty list", () => {
  expect(fingerprintProblems([], "apps/capshug/mobile")).toEqual([
    "Expo's fingerprint has no app config, so apps/capshug/mobile/app.config.ts failed to load and the fingerprint can't tell a native change from a JavaScript one. Run `pnpm exec expo config` in apps/capshug/mobile to see why.",
  ]);
});

test("names an Apple target the fingerprint doesn't hash, so an update can't skip its store build", () => {
  const [problem, ...rest] = unhashedNativeSources(
    [{ type: "dir", filePath: "../../../packages/apple/ios", reasons: ["expoAutolinkingIos"] }],
    ["targets/widget", "../../../packages/apple/ios/Kit", "targets-old/widget"],
    "apps/capshug/mobile",
  );
  expect(rest).toEqual([]);
  expect(problem).toMatch(
    /^Expo's fingerprint doesn't hash this native code in apps\/capshug\/mobile:\n {2}- targets\/widget\n {2}- targets-old\/widget\nA change to it needs a new store build/,
  );
});

test("reads where each pod in a target's pods.rb lives, and flags one it can't place", () => {
  expect(
    podPaths(
      "pod 'QuintalAppleKit', :path => File.join(__dir__, '..', '..', 'node_modules', '@quintal', 'apple', 'ios', 'Kit')\npod 'Other'\n",
      "targets/widget",
    ),
  ).toEqual(["node_modules/@quintal/apple/ios/Kit", null]);
});

test("finds the pods each Apple target links, where the Podfile loads them", () => {
  expect(appleTargetSources(new URL("../../apps/capshug/mobile/", import.meta.url))).toEqual(
    expect.arrayContaining(["targets/widget", "../../../packages/apple/ios/Kit"]),
  );
});

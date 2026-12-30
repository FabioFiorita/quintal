import { execFileSync } from "node:child_process";
import { posix } from "node:path";
import { expect, test } from "vitest";
import {
  appVersionProblems,
  appleTargetSources,
  developmentFiles,
  fingerprintProblems,
  podPaths,
  releaseProblems,
  unhashedNativeSources,
} from "./phone-release.ts";

test("names a missing server client and a bundled local adapter for the platform", () => {
  expect(
    releaseProblems(
      [
        "../../apps/tastik/client/src/features/lists/adapters/local.ts",
        "../../packages/i18n/src/locales.ts",
        "../../node_modules/a-library/src/local.ts",
      ],
      ["client/src/features/lists/adapters/http.ts"],
      "iOS",
    ),
  ).toEqual([
    "The iOS release bundle is missing client/src/features/lists/adapters/http.ts.",
    "The iOS release bundle includes development code from ../../apps/tastik/client/src/features/lists/adapters/local.ts.",
  ]);
});

test("names a phone app that sends PostHog events without the module that reads its version", () => {
  const postHog = ["../../../node_modules/.pnpm/p/node_modules/posthog-react-native/dist/index.js"];
  const problems = (sources: string[], linked: string[]) =>
    appVersionProblems(sources, linked, "apps/tastik/mobile", "iOS");
  expect(problems(postHog, ["expo-updates"])).toEqual([
    expect.stringMatching(
      /^apps\/tastik\/mobile sends PostHog events, but its iOS build doesn't link expo-application,/,
    ),
  ]);
  expect(problems(postHog, ["expo-updates", "expo-application"])).toEqual([]);
  expect(problems(["src/app/index.tsx"], ["expo-updates"])).toEqual([]);
});

test("every name kept out of a release is a file's name, so a rename can't switch a guard off", () => {
  const files = execFileSync("git", ["ls-files", "--", "../apps", "../packages"], {
    cwd: new URL("../", import.meta.url),
    encoding: "utf8",
  })
    .split("\n")
    .map((path) => posix.basename(path));
  expect(
    developmentFiles.filter((name) => !files.some((file) => posix.matchesGlob(file, name))),
  ).toEqual([]);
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
    /^apps\/tastik\/mobile\/app\.config\.ts loads files that change with ordinary work:\n {2}- apps\/tastik\/contracts\/src\/index\.ts\n {2}- apps\/tastik\/mobile\/src\/ui\/font\.ts\nExpo's fingerprint hashes the app's own files/,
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

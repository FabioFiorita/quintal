import { expect, test } from "vitest";
import { newestOfEachVersion, parseBuilds } from "./ios-builds.ts";

const fingerprint = "c4b935120d6f9e9ca430d7e8c7e2c7ef673eae86";

test("keeps the newest build of each version the server still answers", () => {
  const builds = parseBuilds(
    "tastik",
    ["4.9.0-30", "5.0.0-9", "5.0.0-24", "5.0.1-25"]
      .map((name) => `ios/tastik/${name} ${fingerprint}\n`)
      .join(""),
  );
  expect(newestOfEachVersion(builds, "5.0.0").map(({ tag }) => tag)).toEqual([
    "ios/tastik/5.0.1-25",
    "ios/tastik/5.0.0-24",
  ]);
});

test("refuses a tag that records no build or no fingerprint", () => {
  expect(() => parseBuilds("tastik", `ios/tastik/5.0.0 ${fingerprint}`)).toThrow(
    "ios/tastik/5.0.0",
  );
  expect(() => parseBuilds("tastik", "ios/tastik/5.0.0-24 a build")).toThrow("fingerprint");
});

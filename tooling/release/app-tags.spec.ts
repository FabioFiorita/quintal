import { expect, test } from "vitest";
import { macReleases, newestOfEachVersion, parseBuilds } from "./app-tags.ts";

const fingerprint = "c4b935120d6f9e9ca430d7e8c7e2c7ef673eae86";

test("keeps the newest build of each version the server still answers, with its newest update", () => {
  const builds = parseBuilds(
    "ios",
    "tastik",
    ["4.9.0-30", "5.0.0-24", "5.0.0-24-update.10", "5.0.0-24-update.9", "5.0.0-9", "5.0.1-25"]
      .map((name) => `ios/tastik/${name} ${fingerprint}\n`)
      .join(""),
  );
  expect(newestOfEachVersion(builds, "5.0.0").map(({ tag }) => tag)).toEqual([
    "ios/tastik/5.0.1-25",
    "ios/tastik/5.0.0-24-update.10",
  ]);
});

test("refuses a tag that records no build or no fingerprint", () => {
  expect(() => parseBuilds("ios", "tastik", `ios/tastik/5.0.0 ${fingerprint}`)).toThrow(
    "ios/tastik/5.0.0",
  );
  expect(() => parseBuilds("ios", "tastik", "ios/tastik/5.0.0-24 a build")).toThrow("fingerprint");
});

test("keeps the public Mac releases the server still answers", () => {
  const tags = ["tastik-v4.9.0", "tastik-v5.0.0", "tastik-v5.0.0-beta.7", "tastik-v5.1.0-beta.1"];
  expect(macReleases("tastik", tags.join("\n"), "5.0.0")).toEqual(["tastik-v5.0.0"]);
});

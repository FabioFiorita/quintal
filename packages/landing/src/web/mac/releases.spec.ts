import { describe, expect, test } from "vitest";
import { newestMacDownload } from "./releases.ts";
import { sampleRelease } from "./sample-releases.ts";

const download = "https://github.com/FabioFiorita/quintal/releases/download";

describe("the Mac download the page offers", () => {
  test("is the newest published release with a Mac file, by version rather than list order", () => {
    expect(
      newestMacDownload("example", [
        sampleRelease("example", "5.9.0"),
        sampleRelease("example", "5.10.0"),
        sampleRelease("example", "5.2.0"),
      ]),
    ).toEqual({
      version: "5.10.0",
      url: `${download}/example-v5.10.0/App-5.10.0-arm64.dmg`,
    });
  });

  test("skips drafts, prereleases, other products and releases with no Mac update file, as the Mac app's updater does", () => {
    const capshug = { ...sampleRelease("example", "9.0.0"), tag_name: "capshug-v9.0.0" };
    expect(
      newestMacDownload("example", [
        sampleRelease("example", "7.0.0", { draft: true }),
        sampleRelease("example", "6.5.0", { prerelease: true }),
        sampleRelease("example", "6.4.0-beta.1"),
        sampleRelease("example", "6.3.0", { files: ["dmg", "zip"] }),
        sampleRelease("example", "6.2.0", { files: ["linux"] }),
        capshug,
        sampleRelease("example", "6.0.0"),
      ]),
    ).toEqual({ version: "6.0.0", url: `${download}/example-v6.0.0/App-6.0.0-arm64.dmg` });
  });
});

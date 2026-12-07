import { describe, expect, test } from "vitest";
import { newestMacDownload } from "./release.ts";
import { tastikRelease } from "./sample-releases.ts";

const download = "https://github.com/FabioFiorita/quintal/releases/download";

describe("the Mac download the page offers", () => {
  test("is the newest published Tastik release with a Mac file, by version rather than list order", () => {
    expect(
      newestMacDownload([tastikRelease("5.9.0"), tastikRelease("5.10.0"), tastikRelease("5.2.0")]),
    ).toEqual({
      version: "5.10.0",
      url: `${download}/tastik-v5.10.0/Tastik-5.10.0-arm64.dmg`,
    });
  });

  test("skips drafts, prereleases, other products and releases with no Mac update file, as the Mac app's updater does", () => {
    const capshug = { ...tastikRelease("9.0.0"), tag_name: "capshug-v9.0.0" };
    expect(
      newestMacDownload([
        tastikRelease("7.0.0", { draft: true }),
        tastikRelease("6.5.0", { prerelease: true }),
        tastikRelease("6.4.0-beta.1"),
        tastikRelease("6.3.0", { files: ["dmg", "zip"] }),
        tastikRelease("6.2.0", { files: ["linux"] }),
        capshug,
        tastikRelease("6.0.0"),
      ]),
    ).toEqual({ version: "6.0.0", url: `${download}/tastik-v6.0.0/Tastik-6.0.0-arm64.dmg` });
  });

  test("offers the Apple silicon ZIP when a release has no disk image", () => {
    expect(newestMacDownload([tastikRelease("5.0.0", { files: ["zip", "yml"] })])).toEqual({
      version: "5.0.0",
      url: `${download}/tastik-v5.0.0/Tastik-5.0.0-arm64-mac.zip`,
    });
  });

  test("is nothing before any release is published", () => {
    expect(newestMacDownload([])).toBeUndefined();
    expect(newestMacDownload([tastikRelease("5.0.0", { draft: true })])).toBeUndefined();
  });
});

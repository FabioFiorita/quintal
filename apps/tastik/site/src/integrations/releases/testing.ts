import { expect, test } from "vitest";
import type { Release } from "../../features/mac-download/release.ts";
import { tastikRelease } from "../../features/mac-download/sample-releases.ts";
import type { MacReleases } from "./releases.ts";

const download = "https://github.com/FabioFiorita/quintal/releases/download";

export function testMacReleases(create: (releases: readonly Release[]) => MacReleases) {
  test("finds the newest published Mac download", async () => {
    const releases = create([
      tastikRelease("5.2.0", { draft: true }),
      tastikRelease("5.1.0", { files: ["linux"] }),
      tastikRelease("5.0.1"),
      tastikRelease("5.0.0"),
    ]);
    await expect(releases.newest()).resolves.toEqual({
      version: "5.0.1",
      url: `${download}/tastik-v5.0.1/Tastik-5.0.1-arm64.dmg`,
    });
  });

  test("finds nothing before a Mac release is published", async () => {
    await expect(create([]).newest()).resolves.toBeUndefined();
    await expect(
      create([tastikRelease("5.0.0", { draft: true })]).newest(),
    ).resolves.toBeUndefined();
  });
}

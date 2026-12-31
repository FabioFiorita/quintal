import { productReleases, type Release } from "@quintal/desktop/releases";
import { newestMacDownload, type MacReleases } from "./releases.ts";

const download = "https://github.com/FabioFiorita/quintal/releases/download";

type ReleaseFile = "dmg" | "zip" | "yml" | "linux";

export function sampleRelease(
  product: string,
  version: string,
  {
    draft = false,
    prerelease = false,
    files = ["dmg", "zip", "yml"],
  }: { draft?: boolean; prerelease?: boolean; files?: readonly ReleaseFile[] } = {},
): Release {
  const tag = productReleases(product).tag(version);
  const names = {
    dmg: `App-${version}-arm64.dmg`,
    zip: `App-${version}-arm64-mac.zip`,
    yml: "latest-mac.yml",
    linux: `App-${version}.AppImage`,
  };
  return {
    tag_name: tag,
    draft,
    prerelease,
    assets: files.map((file) => ({
      name: names[file],
      browser_download_url: `${download}/${tag}/${names[file]}`,
    })),
  };
}

export function sampleMacReleases(product: string, sample: string | null): MacReleases {
  const samples: Record<string, readonly Release[]> = {
    none: [],
    draft: [sampleRelease(product, "5.0.0", { draft: true })],
  };
  const releases = samples[sample ?? ""] ?? [
    sampleRelease(product, "5.1.0"),
    sampleRelease(product, "5.0.0"),
  ];
  return { newest: async () => newestMacDownload(product, releases) };
}

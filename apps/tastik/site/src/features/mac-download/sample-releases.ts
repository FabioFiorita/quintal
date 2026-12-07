import { releaseTag, type Release } from "@tastik/contracts/releases";

const download = "https://github.com/FabioFiorita/quintal/releases/download";

type ReleaseFile = "dmg" | "zip" | "yml" | "linux";

export function tastikRelease(
  version: string,
  {
    draft = false,
    prerelease = false,
    files = ["dmg", "zip", "yml"],
  }: { draft?: boolean; prerelease?: boolean; files?: readonly ReleaseFile[] } = {},
): Release {
  const tag = releaseTag(version);
  const names = {
    dmg: `Tastik-${version}-arm64.dmg`,
    zip: `Tastik-${version}-arm64-mac.zip`,
    yml: "latest-mac.yml",
    linux: `Tastik-${version}.AppImage`,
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

export const sampleReleases = {
  published: [tastikRelease("5.1.0"), tastikRelease("5.0.0")],
  none: [],
  draft: [tastikRelease("5.0.0", { draft: true })],
} satisfies Record<string, readonly Release[]>;

export type SampleReleases = keyof typeof sampleReleases;

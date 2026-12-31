import { macUpdateFile, productReleases, type Release } from "@quintal/desktop/releases";

export interface MacDownload {
  readonly version: string;
  readonly url: string;
}

export function newestMacDownload(releases: readonly Release[]): MacDownload | undefined {
  const newest = productReleases("tastik").newest(releases, macUpdateFile);
  if (newest === undefined) return undefined;
  const { assets } = newest.release;
  const file =
    assets.find((asset) => asset.name.endsWith(".dmg")) ??
    assets.find((asset) => /arm64.*\.zip$/.test(asset.name));
  return file && { version: newest.version, url: file.browser_download_url };
}

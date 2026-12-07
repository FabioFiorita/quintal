import semver from "semver";
import { z } from "zod";

export const releaseTagPrefix = "tastik-v";
export const macUpdateFile = "latest-mac.yml";

export const releaseSchema = z.object({
  tag_name: z.string(),
  draft: z.boolean(),
  prerelease: z.boolean(),
  assets: z.array(z.object({ name: z.string(), browser_download_url: z.url() })),
});
export type Release = z.infer<typeof releaseSchema>;

export interface MacDownload {
  readonly version: string;
  readonly url: string;
}

function macFile(release: Release) {
  const { assets } = release;
  if (!assets.some((asset) => asset.name === macUpdateFile)) return undefined;
  return (
    assets.find((asset) => asset.name.endsWith(".dmg")) ??
    assets.find((asset) => /arm64.*\.zip$/.test(asset.name))
  );
}

export function newestMacDownload(releases: readonly Release[]): MacDownload | undefined {
  let newest: MacDownload | undefined;
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    if (!release.tag_name.startsWith(releaseTagPrefix)) continue;
    const version = semver.valid(release.tag_name.slice(releaseTagPrefix.length));
    if (version === null || semver.prerelease(version) !== null) continue;
    const file = macFile(release);
    if (file === undefined) continue;
    if (newest === undefined || semver.gt(version, newest.version)) {
      newest = { version, url: file.browser_download_url };
    }
  }
  return newest;
}

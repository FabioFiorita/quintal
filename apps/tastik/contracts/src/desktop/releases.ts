import semver from "semver";
import { z } from "zod";

export const releaseTagPrefix = "tastik-v";
export const macUpdateFile = "latest-mac.yml";

export function releaseTag(version: string) {
  return `${releaseTagPrefix}${version}`;
}

const assetSchema = z.object({ name: z.string(), browser_download_url: z.url() });

export const releaseSchema = z.object({
  tag_name: z.string(),
  draft: z.boolean(),
  prerelease: z.boolean(),
  assets: z.array(assetSchema),
});
export const releasesSchema = z.array(releaseSchema);
export type Release = z.infer<typeof releaseSchema>;
export type ReleaseAsset = z.infer<typeof assetSchema>;

export interface NewestRelease {
  readonly version: string;
  readonly release: Release;
  readonly updateFile: ReleaseAsset;
}

/** The newest published Tastik release, by version, that carries the given update file. */
export function newestRelease(
  releases: readonly Release[],
  updateFile: string,
): NewestRelease | undefined {
  let newest: NewestRelease | undefined;
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    if (!release.tag_name.startsWith(releaseTagPrefix)) continue;
    const version = semver.valid(release.tag_name.slice(releaseTagPrefix.length));
    if (version === null || semver.prerelease(version) !== null) continue;
    const file = release.assets.find((asset) => asset.name === updateFile);
    if (file === undefined) continue;
    if (newest === undefined || semver.gt(version, newest.version)) {
      newest = { version, release, updateFile: file };
    }
  }
  return newest;
}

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

export function newestRelease(
  releases: readonly Release[],
  updateFile: string,
  includeBetas = false,
): NewestRelease | undefined {
  let newest: NewestRelease | undefined;
  for (const release of releases) {
    if (release.draft) continue;
    if (!release.tag_name.startsWith(releaseTagPrefix)) continue;
    const version = semver.valid(release.tag_name.slice(releaseTagPrefix.length));
    if (version === null || release.tag_name !== releaseTag(version)) continue;
    const beta = semver.prerelease(version) !== null;
    if (
      release.prerelease !== beta ||
      (beta && (!includeBetas || !/^\d+\.\d+\.\d+-beta\.[1-9]\d*$/.test(version)))
    )
      continue;
    const name = beta ? updateFile.replace(/^latest-/, "beta-") : updateFile;
    const file = release.assets.find((asset) => asset.name === name);
    if (file === undefined) continue;
    if (newest === undefined || semver.gt(version, newest.version)) {
      newest = { version, release, updateFile: file };
    }
  }
  return newest;
}

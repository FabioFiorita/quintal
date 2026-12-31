import semver from "semver";
import { z } from "zod";

export const macUpdateFile = "latest-mac.yml";

const assetSchema = z.object({ name: z.string(), browser_download_url: z.url() });

const releaseSchema = z.object({
  tag_name: z.string(),
  draft: z.boolean(),
  prerelease: z.boolean(),
  assets: z.array(assetSchema),
});
export const releasesSchema = z.array(releaseSchema);
export type Release = z.infer<typeof releaseSchema>;
type ReleaseAsset = z.infer<typeof assetSchema>;

export interface NewestRelease {
  readonly version: string;
  readonly release: Release;
  readonly updateFile: ReleaseAsset;
}

const numberedBeta = /^\d+\.\d+\.\d+-beta\.[1-9]\d*$/;

export function productReleases(product: string) {
  const prefix = `${product}-v`;
  const tag = (version: string) => `${prefix}${version}`;

  function newest(
    releases: readonly Release[],
    updateFile: string,
    includeBetas = false,
  ): NewestRelease | undefined {
    let found: NewestRelease | undefined;
    for (const release of releases) {
      if (release.draft || !release.tag_name.startsWith(prefix)) continue;
      const version = semver.valid(release.tag_name.slice(prefix.length));
      if (version === null || release.tag_name !== tag(version)) continue;
      const beta = semver.prerelease(version) !== null;
      if (release.prerelease !== beta || (beta && !(includeBetas && numberedBeta.test(version)))) {
        continue;
      }
      const name = beta ? updateFile.replace(/^latest-/, "beta-") : updateFile;
      const file = release.assets.find((asset) => asset.name === name);
      if (file && (!found || semver.gt(version, found.version))) {
        found = { version, release, updateFile: file };
      }
    }
    return found;
  }

  return { tag, newest };
}

export type ProductReleases = ReturnType<typeof productReleases>;

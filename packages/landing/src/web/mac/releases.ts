import { macUpdateFile, productReleases, type Release } from "@quintal/desktop/releases";

export interface MacDownload {
  readonly version: string;
  readonly url: string;
}

export interface MacReleases {
  readonly newest: () => Promise<MacDownload | undefined>;
}

export function newestMacDownload(
  product: string,
  releases: readonly Release[],
): MacDownload | undefined {
  const newest = productReleases(product).newest(releases, macUpdateFile);
  if (newest === undefined) return undefined;
  const { assets } = newest.release;
  const file =
    assets.find((asset) => asset.name.endsWith(".dmg")) ??
    assets.find((asset) => /arm64.*\.zip$/.test(asset.name));
  return file && { version: newest.version, url: file.browser_download_url };
}

export function connectMacReleases(
  product: string,
  samples: (() => Promise<typeof import("./sample-releases.ts")>) | undefined,
): MacReleases {
  async function start(): Promise<MacReleases> {
    if (samples) {
      const { sampleMacReleases } = await samples();
      return sampleMacReleases(product, new URLSearchParams(location.search).get("releases"));
    }
    const { createGitHubReleases } = await import("./github.ts");
    return createGitHubReleases({ product });
  }

  let started: Promise<MacReleases> | undefined;
  return {
    newest: async () => {
      started ??= start();
      return (await started).newest();
    },
  };
}

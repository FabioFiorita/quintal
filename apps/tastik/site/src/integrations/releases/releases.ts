import type { MacDownload } from "../../features/mac-download/release.ts";

export interface MacReleases {
  readonly newest: () => Promise<MacDownload | undefined>;
}

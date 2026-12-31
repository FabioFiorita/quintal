import type { Release } from "@quintal/desktop/releases";
import { newestMacDownload } from "../../features/mac-download/release.ts";
import type { MacReleases } from "./releases.ts";

export function createLocalReleases(releases: readonly Release[]): MacReleases {
  return { newest: async () => newestMacDownload(releases) };
}

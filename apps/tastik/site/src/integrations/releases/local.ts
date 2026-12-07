import type { Release } from "@tastik/contracts/releases";
import { newestMacDownload } from "../../features/mac-download/release.ts";
import type { MacReleases } from "./releases.ts";

export function createLocalReleases(releases: readonly Release[]): MacReleases {
  return { newest: async () => newestMacDownload(releases) };
}

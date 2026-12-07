import { request } from "@octokit/request";
import { releasesSchema } from "@tastik/contracts/releases";
import { newestMacDownload } from "../../features/mac-download/release.ts";
import type { MacReleases } from "./releases.ts";

const repository = { owner: "FabioFiorita", repo: "quintal" };
const mostPages = 10;

export function createGitHubReleases({
  fetch,
}: { fetch?: (input: string, init?: RequestInit) => Promise<Response> } = {}): MacReleases {
  const github = request.defaults({
    headers: { accept: "application/vnd.github+json" },
    request: fetch ? { fetch } : {},
  });
  return {
    async newest() {
      for (let page = 1; page <= mostPages; page++) {
        const response = await github("GET /repos/{owner}/{repo}/releases", {
          ...repository,
          per_page: 100,
          page,
        });
        const found = newestMacDownload(releasesSchema.parse(response.data));
        if (found !== undefined) return found;
        if (!/rel="next"/.test(response.headers.link ?? "")) return undefined;
      }
      return undefined;
    },
  };
}

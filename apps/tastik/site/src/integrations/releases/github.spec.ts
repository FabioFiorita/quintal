import { describe, expect, test } from "vitest";
import type { Release } from "../../features/mac-download/release.ts";
import { tastikRelease } from "../../features/mac-download/sample-releases.ts";
import { createGitHubReleases } from "./github.ts";
import { testMacReleases } from "./testing.ts";

const releasesOnGitHub = "https://api.github.com/repos/FabioFiorita/quintal/releases";

function releasePages(releases: readonly Release[], perPage = 2) {
  const asked: string[] = [];
  const fetch = async (input: string) => {
    const url = new URL(input);
    asked.push(url.href);
    if (url.origin + url.pathname !== releasesOnGitHub) return new Response(null, { status: 404 });
    const page = Number(url.searchParams.get("page") ?? "1");
    const shown = releases.slice((page - 1) * perPage, page * perPage);
    const next = new URL(url);
    next.searchParams.set("page", String(page + 1));
    const more = page * perPage < releases.length;
    return Response.json(shown, { headers: more ? { link: `<${next.href}>; rel="next"` } : {} });
  };
  return { fetch, asked };
}

describe("GitHub releases", () => {
  testMacReleases((releases) => createGitHubReleases(releasePages(releases)));

  test("reads further pages only until one has a Mac download", async () => {
    const pages = releasePages([
      tastikRelease("5.2.0", { draft: true }),
      tastikRelease("5.1.0", { files: ["linux"] }),
      tastikRelease("5.0.1"),
      tastikRelease("5.0.0"),
      tastikRelease("4.9.0"),
    ]);
    await expect(createGitHubReleases(pages).newest()).resolves.toMatchObject({
      version: "5.0.1",
    });
    expect(pages.asked).toHaveLength(2);
  });

  test("fails when GitHub refuses, so the page can offer to try again", async () => {
    const releases = createGitHubReleases({
      fetch: async () => Response.json({ message: "rate limited" }, { status: 403 }),
    });
    await expect(releases.newest()).rejects.toMatchObject({ status: 403 });
  });
});

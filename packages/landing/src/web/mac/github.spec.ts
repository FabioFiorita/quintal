import { describe, expect, test } from "vitest";
import { createGitHubReleases } from "./github.ts";

describe("GitHub releases", () => {
  test("fails when GitHub refuses, so the page can offer to try again", async () => {
    const releases = createGitHubReleases({
      product: "example",
      fetch: async () => Response.json({ message: "rate limited" }, { status: 403 }),
    });
    await expect(releases.newest()).rejects.toMatchObject({ status: 403 });
  });
});

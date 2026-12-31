import { existsSync } from "node:fs";
import { appWebPaths } from "@porcelain/contracts";
import { appLinkPathsClaim } from "@quintal/auth/testing";
import { expect, test } from "vitest";
import { claimedWebLinks } from "./claimed.ts";

test.each([
  ["/app/topics/0b6f3c2e/review", "", "/topics/0b6f3c2e"],
  ["/app/topics/0b6f3c2e/explainer", "", "/topics/0b6f3c2e"],
  ["/app/topics/0b6f3c2e", "", "/topics/0b6f3c2e"],
  [
    "/app/topics/0b6f3c2e/review",
    "evidence=e1&proof=open",
    "/topics/0b6f3c2e?evidence=e1&proof=open",
  ],
])("a tapped link to %s opens the review in the app, at its place", (path, search, screen) => {
  expect(appLinkPathsClaim(appWebPaths, path)).toBe(true);
  expect(claimedWebLinks.route(path, search)).toBe(screen);
  expect(existsSync(new URL("../../app/topics/[topicId]/index.tsx", import.meta.url))).toBe(true);
});

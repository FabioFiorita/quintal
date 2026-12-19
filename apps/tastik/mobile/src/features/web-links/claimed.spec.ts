import { existsSync } from "node:fs";
import { appLinkPathsClaim } from "@quintal/auth/testing";
import { phoneAppWebPaths, webCredentialHosts } from "@tastik/contracts";
import { expect, test } from "vitest";
import { claimedWebLinks } from "./claimed.ts";

function routeFile(screen: string) {
  const app = new URL("../../app/", import.meta.url);
  const file =
    screen === "/" ? "index.tsx" : screen.replace(/^\/lists\/[^/]+$/, "lists/[listId]/index.tsx");
  return new URL(file, app);
}

test("the app opens links for the same sites it shares sign-ins with", () => {
  expect(claimedWebLinks.hosts).toEqual(webCredentialHosts);
});

test.each([
  ["/app", "/"],
  ["/app/", "/"],
  ["/app/lists/0b6f3c2e", "/lists/0b6f3c2e"],
  ["/app/lists/0b6f3c2e/", "/lists/0b6f3c2e"],
])("a tapped link to %s, which the site hands to the app, opens %s", (path, screen) => {
  expect(appLinkPathsClaim(phoneAppWebPaths, path)).toBe(true);
  expect(claimedWebLinks.route(path, "")).toBe(screen);
  expect(existsSync(routeFile(screen))).toBe(true);
});

test("the invitation email's link opens the app on creating the account, and other link details don't", () => {
  expect(claimedWebLinks.route("/app/", "utm_source=email&invited=1")).toBe("/welcome?invited=1");
  expect(claimedWebLinks.route("/app/", "lang=pt-BR")).toBe("/");
});

test.each(["/app/lists/abc/items/def", "/app/account", "/app/subscribe", "/lists/abc"])(
  "%s has no screen of its own, so the app opens its first screen or the path as it is",
  (path) => {
    expect(claimedWebLinks.route(path, "")).toBeNull();
  },
);

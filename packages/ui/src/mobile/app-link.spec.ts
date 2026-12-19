import { describe, expect, test } from "vitest";
import { appLinkTo, keepPlaceOnAppLink } from "./app-link.ts";

describe("an incoming app link", () => {
  const redirect = keepPlaceOnAppLink("example://");

  test.each(["example://", "example:///", "example:"])(
    "%s brings a running app forward on the screen the person was on",
    (path) => {
      expect(redirect({ path, initial: false })).toBeNull();
    },
  );

  test("opens a closed app where it starts, as the app icon does", () => {
    expect(redirect({ path: "example://", initial: true })).toBe("example://");
  });

  test.each([
    "example://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081",
    "example://medicines/abc",
    "example://?token=abc",
    "other://",
    "/",
  ])("%s still navigates as it did", (path) => {
    expect(redirect({ path, initial: false })).toBe(path);
    expect(redirect({ path, initial: true })).toBe(path);
  });
});

describe("a web link the app claims", () => {
  const redirect = keepPlaceOnAppLink("example://", {
    hosts: ["example.com", "dev.example.com"],
    route: (pathname, search) => {
      if (pathname === "/app" || pathname === "/app/") return search === "gift=1" ? "/gift" : "/";
      const list = /^\/app\/lists\/([^/]+)\/?$/.exec(pathname);
      return list ? `/lists/${list[1]}` : null;
    },
  });

  test.each([
    ["https://example.com/app", "/"],
    ["https://example.com/app/", "/"],
    ["https://dev.example.com/app/?lang=pt-BR", "/"],
    ["https://example.com/app/lists/abc", "/lists/abc"],
    ["https://example.com/app/lists/abc/", "/lists/abc"],
    ["https://example.com/app/lists/abc#top", "/lists/abc"],
    ["/app/lists/abc", "/lists/abc"],
    ["/app/", "/"],
    ["https://example.com/app/?gift=1#top", "/gift"],
    ["/app/?gift=1", "/gift"],
  ])("%s opens %s, from a closed app and in a running one", (path, screen) => {
    expect(redirect({ path, initial: true })).toBe(screen);
    expect(redirect({ path, initial: false })).toBe(screen);
  });

  test.each([
    "https://example.com/app/lists/abc/items/def",
    "https://example.com/app/lists/",
    "https://example.com/app/nowhere",
  ])("%s, which the app can't show, opens the first screen", (path) => {
    expect(redirect({ path, initial: false })).toBe("/");
  });

  test.each([
    "https://elsewhere.example/app/lists/abc",
    "https://example.com@elsewhere.example/app/lists/abc",
    "http://example.com/app/lists/abc",
    "example://lists/abc",
    "/lists/abc",
  ])("%s still navigates as it did", (path) => {
    expect(redirect({ path, initial: false })).toBe(path);
  });

  test("the app's own bare link still keeps a running app where it was", () => {
    expect(redirect({ path: "example://", initial: false })).toBeNull();
  });
});

describe("a page the app asks to open itself", () => {
  test.each([
    ["example://", "/medicines/abc"],
    ["example://", "medicines/abc"],
    ["example:///", "/medicines/abc"],
  ])("%s with %s becomes a link that enters the app like any other", (appLink, path) => {
    const link = appLinkTo(appLink, path);
    expect(link).toBe("example://medicines/abc");
    expect(keepPlaceOnAppLink(appLink)({ path: link, initial: false })).toBe(link);
  });
});

import { describe, expect, test } from "vitest";
import { keepPlaceOnAppLink } from "./app-link.ts";

describe("an incoming app link", () => {
  const redirect = keepPlaceOnAppLink("example://");

  test("example:// brings a running app forward on the screen the person was on, and opens a closed one at its start", () => {
    expect(redirect({ path: "example://", initial: false })).toBeNull();
    expect(redirect({ path: "example://", initial: true })).toBe("example://");
  });

  test.each(["example://medicines/abc", "example://?token=abc", "other://"])(
    "%s still navigates as it did",
    (path) => {
      expect(redirect({ path, initial: false })).toBe(path);
      expect(redirect({ path, initial: true })).toBe(path);
    },
  );
});

describe("a web link the app claims", () => {
  const redirect = keepPlaceOnAppLink("example://", {
    hosts: ["example.com", "preview.example.com"],
    route: (pathname, search) => {
      if (pathname === "/app" || pathname === "/app/") return search === "gift=1" ? "/gift" : "/";
      const list = /^\/app\/lists\/([^/]+)\/?$/.exec(pathname);
      return list ? `/lists/${list[1]}` : null;
    },
  });

  test.each([
    ["https://example.com/app", "/"],
    ["https://example.com/app/lists/abc", "/lists/abc"],
    ["/app/lists/abc", "/lists/abc"],
    ["https://example.com/app/?gift=1#top", "/gift"],
    ["/app?gift=1", "/gift"],
  ])("%s opens %s, from a closed app and in a running one", (path, screen) => {
    expect(redirect({ path, initial: true })).toBe(screen);
    expect(redirect({ path, initial: false })).toBe(screen);
  });

  test.each([
    "https://elsewhere.example/app/lists/abc",
    "https://example.com@elsewhere.example/app/lists/abc",
  ])("%s still navigates as it did", (path) => {
    expect(redirect({ path, initial: false })).toBe(path);
  });
});

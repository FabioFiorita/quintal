import { describe, expect, test } from "vitest";
import { keepPlaceOnAppLink } from "./app-link.ts";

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

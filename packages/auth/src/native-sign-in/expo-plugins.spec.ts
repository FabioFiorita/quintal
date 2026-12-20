import { expect, test } from "vitest";
import { googleIosUrlScheme } from "./expo-plugins.ts";

test("iOS returns from Google through the reversed iOS client ID", () => {
  expect(googleIosUrlScheme("1234-abcd.apps.googleusercontent.com")).toBe(
    "com.googleusercontent.apps.1234-abcd",
  );
});

test("a build without a Google iOS client ID still gets a scheme the plugin accepts", () => {
  for (const unset of [undefined, "", "  "]) {
    expect(googleIosUrlScheme(unset)).toBe("com.googleusercontent.apps.not-configured");
  }
});

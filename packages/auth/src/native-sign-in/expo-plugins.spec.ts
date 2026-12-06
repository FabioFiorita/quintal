import { expect, test } from "vitest";
import { googleIosUrlScheme, nativeSignInPlugins } from "./expo-plugins.ts";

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

test("adds Sign in with Apple's entitlement and Google's return scheme", () => {
  expect(nativeSignInPlugins("1234-abcd.apps.googleusercontent.com")).toEqual([
    "expo-apple-authentication",
    [
      "@react-native-google-signin/google-signin",
      { iosUrlScheme: "com.googleusercontent.apps.1234-abcd" },
    ],
  ]);
});

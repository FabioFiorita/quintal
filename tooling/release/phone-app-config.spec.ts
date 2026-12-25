import { expect, test } from "vitest";
import { googleIosUrlScheme } from "./phone-app-config.ts";

test("iOS returns from Google through the reversed iOS client ID", () => {
  expect(googleIosUrlScheme("1234-abcd.apps.googleusercontent.com")).toBe(
    "com.googleusercontent.apps.1234-abcd",
  );
});

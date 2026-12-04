import { phoneSchemes } from "@tastik/contracts";
import { expect, test } from "vitest";
import config, { backgrounds, variants } from "./app.config.ts";

test("the server trusts every phone build's scheme, so sign-in works from each of them", () => {
  for (const { scheme } of Object.values(variants)) {
    expect(phoneSchemes, `Add "${scheme}" to phoneSchemes in @tastik/contracts`).toContain(scheme);
  }
});

test("the splash and launch background are the theme's background, so launching doesn't flash another colour", () => {
  expect(backgrounds).toEqual({ light: "#ffffff", dark: "#0c0a09" });
  expect(config.backgroundColor).toBe(backgrounds.light);
  const splash = config.plugins?.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
  );
  expect(splash?.[1]).toMatchObject({
    backgroundColor: backgrounds.light,
    dark: { backgroundColor: backgrounds.dark },
  });
});

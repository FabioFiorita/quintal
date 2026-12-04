import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { phoneSchemes } from "@tastik/contracts";
import { expect, test } from "vitest";
import { sansFamily } from "../../../tooling/lint/mobile-tokens.ts";
import config, { backgrounds, revenueCatPaywallFonts, variants } from "./app.config.ts";
import { fontFamily } from "./src/ui/font.ts";

function pluginOptions(name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name);
  if (!Array.isArray(plugin)) throw new Error(`app.config.ts has no ${name} plugin.`);
  return plugin[1] as Record<string, unknown>;
}

test("the server trusts every phone build's scheme, so sign-in works from each of them", () => {
  for (const { scheme } of Object.values(variants)) {
    expect(phoneSchemes, `Add "${scheme}" to phoneSchemes in @tastik/contracts`).toContain(scheme);
  }
});

test("the splash and launch background are the theme's background, so launching doesn't flash another colour", () => {
  expect(backgrounds).toEqual({ light: "#ffffff", dark: "#0c0a09" });
  expect(config.backgroundColor).toBe(backgrounds.light);
  expect(pluginOptions("expo-splash-screen")).toMatchObject({
    backgroundColor: backgrounds.light,
    dark: { backgroundColor: backgrounds.dark },
  });
});

const familyName = 1;
const postScriptName = 6;

function fontName(file: string, id: number) {
  const font = readFileSync(new URL(file, import.meta.url));
  const tables = font.readUInt16BE(4);
  for (let table = 0; table < tables; table += 1) {
    const entry = 12 + table * 16;
    if (font.toString("latin1", entry, entry + 4) !== "name") continue;
    const start = font.readUInt32BE(entry + 8);
    const strings = start + font.readUInt16BE(start + 4);
    for (let record = 0; record < font.readUInt16BE(start + 2); record += 1) {
      const at = start + 6 + record * 12;
      if (font.readUInt16BE(at + 6) !== id) continue;
      const offset = strings + font.readUInt16BE(at + 10);
      const text = Buffer.from(font.subarray(offset, offset + font.readUInt16BE(at + 8)));
      return font.readUInt16BE(at) === 1
        ? text.toString("latin1")
        : text.swap16().toString("utf16le");
    }
  }
  throw new Error(`${file} has no name ${id}.`);
}

test("the phone draws text in the theme's font, embedded under that family name", () => {
  const theme = readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8");
  expect(sansFamily(theme)?.value).toBe(fontFamily);
  const android = pluginOptions("expo-font").android as { fonts: unknown[] };
  expect(android.fonts).toContainEqual(expect.objectContaining({ fontFamily }));
});

test("RevenueCat's paywall finds its fonts in the Android app, so the first paywall isn't in the system font", () => {
  const android = pluginOptions("expo-font").android as { fonts: unknown[] };
  for (const file of revenueCatPaywallFonts) {
    expect(android.fonts).toContain(file);
    expect(fontName(file, familyName)).toBe(fontFamily);
    expect(basename(file, ".ttf"), `${file} must be named after its PostScript name`).toBe(
      fontName(file, postScriptName),
    );
  }
});

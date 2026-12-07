import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { appleAppIds, phoneSchemes, webCredentialHosts } from "@tastik/contracts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, test } from "vitest";
import { fontName, fontNameIds } from "../../../tooling/checks/font-names.ts";
import {
  introspectExpoConfig,
  permissionReasons,
  untranslatedPermissionReasons,
} from "../../../tooling/checks/ios-permission-reasons.ts";
import { themeFont } from "../../../tooling/lint/mobile-tokens.ts";
import config, { dictationPermissions, revenueCatPaywallFonts } from "./app.config.ts";
import { appStoreUrl } from "./src/store-listing.ts";
import { fontFamily } from "./src/ui/font.ts";

function pluginOptions(name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name);
  if (!Array.isArray(plugin)) throw new Error(`app.config.ts has no ${name} plugin.`);
  return plugin[1] as Record<string, unknown>;
}

test("every phone build is the one store app, so sign-in, purchases and pushes need one setup", () => {
  expect(config.ios?.bundleIdentifier).toBe("com.fabiofiorita.Tastik");
  expect(config.android?.package).toBe("com.fabiofiorita.Tastik");
  expect(phoneSchemes, "The server trusts the phone's scheme, so sign-in works from it").toEqual([
    config.scheme,
  ]);
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
});

test("the phone draws body text and headings in the theme's font, embedded under that family name", () => {
  const theme = readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8");
  expect(themeFont(theme, "--font-sans")?.value).toBe(fontFamily);
  expect(themeFont(theme, "--font-heading")?.value).toBe(fontFamily);
  const android = pluginOptions("expo-font").android as { fonts: unknown[] };
  expect(android.fonts).toContainEqual(expect.objectContaining({ fontFamily }));
});

test("RevenueCat's paywall finds its fonts in the Android app, so the first paywall isn't in the system font", () => {
  const android = pluginOptions("expo-font").android as { fonts: unknown[] };
  for (const file of revenueCatPaywallFonts) {
    expect(android.fonts).toContain(file);
    const url = new URL(file, import.meta.url);
    expect(fontName(url, fontNameIds.family)).toBe(fontFamily);
    expect(basename(file, ".ttf"), `${file} must be named after its PostScript name`).toBe(
      fontName(url, fontNameIds.postScript),
    );
  }
});

test("dictation can ask for the microphone and speech recognition on both phones", () => {
  expect(pluginOptions("expo-speech-recognition")).toEqual(dictationPermissions);
  expect(
    pluginOptions("expo-image-picker").microphonePermission,
    "microphonePermission: false on expo-image-picker removes RECORD_AUDIO from the Android manifest and the microphone reason from iOS, which turns dictation off",
  ).toBe(dictationPermissions.microphonePermission);
});

test("iOS links the app to every server it signs in to, so 1Password and Passwords offer that site's logins", () => {
  expect(appleAppIds).toEqual([`9QH8M89WF9.${config.ios?.bundleIdentifier}`]);
  expect(config.ios?.associatedDomains).toEqual(
    webCredentialHosts.map((host) => `webcredentials:${host}`),
  );
});

test("an iPhone in Brazilian Portuguese asks for every permission in Portuguese, and one in English asks in English", () => {
  const introspected = introspectExpoConfig(new URL("./", import.meta.url));
  expect(Object.keys(permissionReasons(introspected.ios?.infoPlist))).toContain(
    "NSCameraUsageDescription",
  );
  expect(untranslatedPermissionReasons(introspected, "pt-BR")).toEqual([]);
  expect(introspected.ios?.infoPlist).toMatchObject({
    CFBundleAllowMixedLocalizations: true,
    CFBundleLocalizations: ["en", "pt-BR"],
  });
});

test("the native app can sign in with Apple and return from Google's sign-in", () => {
  expect(config.plugins).toContain("expo-apple-authentication");
  expect(pluginOptions("@react-native-google-signin/google-signin").iosUrlScheme).toMatch(
    /^com\.googleusercontent\.apps\.[\w-]+$/,
  );
});

import { readFileSync } from "node:fs";
import { appleAppIds, phoneSchemes, webCredentialHosts } from "@capshug/contracts";
import appVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import { appStoreUrl } from "@capshug/i18n/site";
import { expect, test } from "vitest";
import { familyName } from "../../../tooling/checks/font-names.ts";
import {
  introspectExpoConfig,
  permissionReasons,
  untranslatedPermissionReasons,
} from "../../../tooling/checks/ios-permission-reasons.ts";
import { themeFont } from "../../../tooling/lint/mobile-tokens.ts";
import config, { headingFontFiles } from "./app.config.ts";
import { headingFont } from "./src/ui/font.ts";

function pluginOptions(name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name);
  if (!Array.isArray(plugin)) throw new Error(`app.config.ts has no ${name} plugin.`);
  return plugin[1] as Record<string, unknown>;
}

test("every phone build is the one store app, so sign-in, purchases and pushes need one setup", () => {
  expect(config.ios?.bundleIdentifier).toBe("com.fabiofiorita.meuMedicamento");
  expect(config.android?.package).toBe("com.fabiofiorita.meuMedicamento");
  expect(phoneSchemes, "The server trusts the phone's scheme, so sign-in works from it").toEqual([
    config.scheme,
  ]);
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
});

test("the phone draws headings in the theme's heading font, embedded under that family name", () => {
  const theme = readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8");
  expect(themeFont(theme, "--font-heading")?.value).toBe(headingFont);
  const { android, ios } = pluginOptions("expo-font") as {
    android: { fonts: unknown[] };
    ios: { fonts: string[] };
  };
  expect(android.fonts).toContainEqual(expect.objectContaining({ fontFamily: headingFont }));
  expect(ios.fonts).toEqual(headingFontFiles);
  for (const file of headingFontFiles) {
    expect(familyName(new URL(file, import.meta.url)), file).toBe(headingFont);
  }
});

test("REM-6: the phone wakes for a silent push, so a reminder taken elsewhere goes away", () => {
  expect(pluginOptions("expo-notifications")).toEqual({
    enableBackgroundRemoteNotifications: true,
  });
});

test("the phone asks for the camera, photos and microphone with Capshug's reasons", () => {
  const microphone = pluginOptions("expo-speech-recognition")["microphonePermission"];
  expect(microphone).toEqual(expect.stringContaining("microphone"));
  expect(pluginOptions("expo-speech-recognition")["speechRecognitionPermission"]).toEqual(
    expect.stringContaining("text"),
  );
  expect(pluginOptions("expo-image-picker")).toEqual({
    photosPermission: expect.stringContaining("medicine box or prescription"),
    cameraPermission: expect.stringContaining("medicine box or prescription"),
    microphonePermission: microphone,
  });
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

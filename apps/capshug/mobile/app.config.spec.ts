import { existsSync, readdirSync, readFileSync } from "node:fs";
import { appleAppIds, phoneSchemes, stockUnits, webCredentialHosts } from "@capshug/contracts";
import appVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import { wording } from "@capshug/i18n";
import { appStoreUrl } from "@capshug/i18n/site";
import { phrasesInSwift, shortcutPhrases, widgetStrings } from "@quintal/apple";
import { expect, test } from "vitest";
import { familyName, paywallFontProblems } from "../../../tooling/checks/font-names.ts";
import {
  introspectExpoConfig,
  permissionReasons,
  untranslatedPermissionReasons,
} from "../../../tooling/checks/ios-permission-reasons.ts";
import { mobileTokens, themeFont } from "../../../tooling/lint/mobile-tokens.ts";
import { appleAppIds as appleRegistrations } from "../../../tooling/release/apple-app-ids.ts";
import { appGroup } from "./identity.ts";
import { alarmTint } from "./src/integrations/alarms/tint.ts";
import config, { headingFontFiles, revenueCatPaywallFonts } from "./app.config.ts";
import { appShortcuts } from "./src/features/widgets/shortcuts.ts";
import { sessionKey } from "./src/session-key.ts";
import { headingFont } from "./src/ui/font.ts";

function pluginOptions(name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name);
  if (!Array.isArray(plugin)) throw new Error(`app.config.ts has no ${name} plugin.`);
  return plugin[1] as Record<string, unknown>;
}

test("the default app keeps the store identity", () => {
  expect(config.ios?.bundleIdentifier).toBe("com.fabiofiorita.meuMedicamento");
  expect(config.android?.package).toBe("com.fabiofiorita.meuMedicamento");
  expect(phoneSchemes, "The server trusts the phone's scheme, so sign-in works from it").toContain(
    config.scheme,
  );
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

test("RevenueCat's paywall finds Outfit in the Android app, so a new person's first paywall isn't in the system font", () => {
  const android = pluginOptions("expo-font").android as { fonts: unknown[] };
  expect(
    paywallFontProblems({
      family: headingFont,
      files: revenueCatPaywallFonts,
      androidFonts: android.fonts,
      base: new URL(import.meta.url),
    }),
  ).toEqual([]);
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
  expect(appleAppIds).toContain(`${config.ios?.appleTeamId}.${config.ios?.bundleIdentifier}`);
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

test("SYS-1: the Next medicine widget takes the old widget's bundle ID and shares the app's App Group, session and wording", async () => {
  const target = JSON.parse(
    readFileSync(new URL("./targets/widget/expo-target.config.json", import.meta.url), "utf8"),
  ) as { type: string; bundleIdentifier: string; entitlements: Record<string, unknown> };
  expect(config.plugins).toContain("@bacons/apple-targets");
  expect(target.type).toBe("widget");
  expect(
    appleRegistrations.capshug.extensions.map(({ bundleIdentifier }) => bundleIdentifier),
    "The widget builds under the old widget extension's registered ID",
  ).toEqual([`${config.ios?.bundleIdentifier}${target.bundleIdentifier}`]);
  expect(
    target.entitlements,
    "With no App Groups of its own, the widget gets the app's, so the two read one folder",
  ).toEqual({});
  expect(
    config.ios?.entitlements,
    "The session moves out of the app's default keychain group, its app ID; a keychain-access-groups entitlement would change that group and leave the old session behind",
  ).not.toHaveProperty("keychain-access-groups");
  const swift = readFileSync(
    new URL("./targets/widget/_shared/Capshug.swift", import.meta.url),
    "utf8",
  );
  expect(swift).toContain(`hasPrefix("com.fabiofiorita.capshug.preview")`);
  expect(swift).toContain(`? "group.com.fabiofiorita.capshug.preview"`);
  expect(swift).toContain(`: "${appGroup}"`);
  expect(swift).toContain(`static let sessionKey = "${sessionKey}"`);
  const theme = mobileTokens(readFileSync(new URL("./src/ui/theme.css", import.meta.url), "utf8"));
  for (const variant of [theme.light, theme.dark]) {
    const [red, green, blue] = (variant.get("--primary")?.value.match(/[0-9a-f]{2}/gi) ?? []).map(
      (pair) => Number.parseInt(pair, 16),
    );
    expect(
      swift,
      "The widget's Take button uses the app's violet, --primary in src/ui/theme.css, in light and dark",
    ).toContain(
      `static let violet = Color(red: ${red} / 255, green: ${green} / 255, blue: ${blue} / 255)`,
    );
  }
  const rgb = (hex: string | undefined) => {
    const [red, green, blue] = (hex?.match(/[0-9a-f]{2}/gi) ?? []).map((pair) =>
      Number.parseInt(pair, 16),
    );
    return `red: ${red} / 255, green: ${green} / 255, blue: ${blue} / 255`;
  };
  expect(
    swift,
    "The widgets word a running-low stock in --running-low from src/ui/theme.css, light and dark",
  ).toContain(
    `traits.userInterfaceStyle == .dark\n        ? UIColor(${rgb(theme.dark.get("--running-low")?.value)}, alpha: 1)\n        : UIColor(${rgb(theme.light.get("--running-low")?.value)}, alpha: 1)`,
  );
  const islandViolet = theme.dark.get("--selected")?.value;
  expect(
    alarmTint,
    "AlarmKit draws the alarm's title and app name in its tint on the Dynamic Island, which is always black, so alarms use the dark theme's light violet, --selected in src/ui/theme.css",
  ).toBe(islandViolet);
  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = (hex.match(/[0-9a-f]{2}/gi) ?? []).map((pair) => {
      const channel = Number.parseInt(pair, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  expect(
    (luminance(alarmTint) + 0.05) / 0.05,
    "The alarm's tint must read on the Dynamic Island's black at 4.5:1 or more",
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    readFileSync(
      new URL("./targets/widget/_shared/Localizable.xcstrings", import.meta.url),
      "utf8",
    ),
    "Run pnpm --filter @capshug/mobile widget:strings after changing the widget's or Siri's wording. It lives in _shared, so the intents the app runs for Siri find it too",
  ).toBe(widgetStrings(wording));
});

test("SYS-4: Siri's phrases are the wording's, and the app can have Siri read the medicines again", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  expect(
    read("./targets/widget/_shared/AppShortcuts.xcstrings"),
    "Run pnpm --filter @capshug/mobile widget:strings after changing a shortcut.* phrase",
  ).toBe(shortcutPhrases(wording));
  const siri = read("./targets/widget/_shared/Siri.swift");
  expect(
    phrasesInSwift(siri),
    "Each App Shortcut phrase in Siri.swift is an English shortcut.* phrase from @capshug/i18n, so Siri finds its Portuguese",
  ).toEqual(Object.keys(JSON.parse(shortcutPhrases(wording)).strings).sort());
  expect(siri).toContain(`@objc(${appShortcuts})`);
});

test("SYS-2: the medicine widget writes what the stock is counted in, for every unit the server sends", () => {
  const swift = readFileSync(
    new URL("./targets/widget/MedicineWidgetViews.swift", import.meta.url),
    "utf8",
  );
  const known = /private let stockUnits: Set<String> = \[([^\]]*)\]/.exec(swift)?.[1] ?? "";
  expect(
    [...known.matchAll(/"(\w+)"/g)].map(([, unit]) => unit).sort(),
    "stockUnits in MedicineWidgetViews.swift lists the contracts' stockUnits",
  ).toEqual([...stockUnits].sort());
  for (const unit of stockUnits) {
    expect(wording.en).toHaveProperty([`widget.unit.${unit}`]);
    expect(wording.en).toHaveProperty([`widget.unit.${unit}One`]);
  }
});

test("SYS-8: a medicine tapped in Spotlight opens Capshug on its page through the app's router", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  expect(
    read("./targets/widget/_shared/MedicineEntity.swift"),
    "OpenMedicineIntent hands /medicines/<id> to the app's router with RequestedPages from @quintal/apple",
  ).toContain('RequestedPages.open("/medicines/\\(target.id)")');
  const targets = readdirSync(new URL("./targets/widget/", import.meta.url), { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".swift"));
  for (const file of targets) {
    expect(
      read(`./targets/widget/${file}`),
      `${file}: iOS refuses OpenURLIntent with the app's own scheme ("launch is prohibited"); open a page with RequestedPages.open from @quintal/apple instead`,
    ).not.toContain("OpenURLIntent");
  }
  expect(
    existsSync(new URL("./src/app/(tabs)/(medicines)/medicines/[medicineId].tsx", import.meta.url)),
    "Spotlight opens /medicines/<id>; keep the medicine page at that route or change OpenMedicineIntent with it",
  ).toBe(true);
});

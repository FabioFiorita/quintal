import { existsSync, readdirSync, readFileSync } from "node:fs";
import { phrasesInSwift, shortcutPhrases, widgetStrings } from "@quintal/apple";
import {
  appleAppIds,
  appLink,
  listColors,
  listIcons,
  phoneSchemes,
  webCredentialHosts,
} from "@tastik/contracts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, test } from "vitest";
import { paywallFontProblems } from "../../../tooling/checks/font-names.ts";
import {
  introspectExpoConfig,
  permissionReasons,
  untranslatedPermissionReasons,
} from "../../../tooling/checks/ios-permission-reasons.ts";
import { hexColor, mobileTokens, themeFont } from "../../../tooling/lint/mobile-tokens.ts";
import { appleAppIds as appleRegistrations } from "../../../tooling/release/apple-app-ids.ts";
import appGroup from "./app-group.json" with { type: "json" };
import config, { dictationPermissions, revenueCatPaywallFonts } from "./app.config.ts";
import { wording } from "@tastik/i18n";
import { appStoreUrl } from "@tastik/i18n/site";
import { appShortcuts } from "./src/features/widgets/shortcuts.ts";
import { sessionKey } from "./src/session-key.ts";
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
  expect(
    paywallFontProblems({
      family: fontFamily,
      files: revenueCatPaywallFonts,
      androidFonts: android.fonts,
      base: new URL(import.meta.url),
    }),
  ).toEqual([]);
});

test("dictation can ask for the microphone and speech recognition on both phones", () => {
  expect(pluginOptions("expo-speech-recognition")).toEqual(dictationPermissions);
  expect(
    pluginOptions("expo-image-picker").microphonePermission,
    "microphonePermission: false on expo-image-picker removes RECORD_AUDIO from the Android manifest and the microphone reason from iOS, which turns dictation off",
  ).toBe(dictationPermissions.microphonePermission);
});

test("iOS links the app to every server it signs in to, so 1Password and Passwords offer that site's logins and its list links open the app", () => {
  expect(appleAppIds).toEqual([`${config.ios?.appleTeamId}.${config.ios?.bundleIdentifier}`]);
  expect(config.ios?.associatedDomains).toEqual([
    ...webCredentialHosts.map((host) => `webcredentials:${host}`),
    ...webCredentialHosts.map((host) => `applinks:${host}`),
  ]);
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

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("WGT-1: the list widget replaces the old app's widget and shares the app's App Group, session and wording", () => {
  const target = JSON.parse(read("./targets/widget/expo-target.config.json")) as {
    type: string;
    bundleIdentifier: string;
    entitlements: Record<string, unknown>;
  };
  expect(config.plugins).toContain("@bacons/apple-targets");
  expect(target.type).toBe("widget");
  expect(
    appleRegistrations.tastik.extensions.map(({ bundleIdentifier }) => bundleIdentifier),
    "The widget builds under the old widget extension's registered ID",
  ).toContain(`${config.ios?.bundleIdentifier}${target.bundleIdentifier}`);
  expect(
    target.entitlements,
    "With no App Groups of its own, the widget gets the app's, so the two read one folder",
  ).toEqual({});
  expect(
    config.ios?.entitlements,
    "The session moves out of the app's default keychain group, its app ID; a keychain-access-groups entitlement would change that group and leave the old session behind",
  ).not.toHaveProperty("keychain-access-groups");
  const shared = read("./targets/widget/_shared/Tastik.swift");
  expect(shared).toContain(`static let appGroup = "${appGroup.id}"`);
  expect(shared).toContain(`static let sessionKey = "${sessionKey}"`);
  expect(
    read("./targets/widget/TastikListWidget.swift"),
    "The kind, the setting's type and its parameter are the old app's, so a widget already on a Home Screen stays",
  ).toMatch(
    /struct SelectWidgetListIntent: [\s\S]*var list: TastikListEntity\?[\s\S]*kind: "TastikListWidget"/,
  );
  expect(
    read("./targets/widget/_shared/Localizable.xcstrings"),
    "Run pnpm --filter @tastik/mobile widget:strings after changing a widget.* text in @tastik/i18n",
  ).toBe(widgetStrings(wording));
});

test("WGT-1: the widget draws every list colour and icon in the app's colours and font", () => {
  const swift = read("./targets/widget/Theme.swift");
  const theme = mobileTokens(read("./src/ui/theme.css"));
  const color = (token: string) => {
    const hex = [theme.light, theme.dark].map((variant) =>
      hexColor(variant.get(token)?.value ?? "").replace("#", "0x"),
    );
    return `color(${hex.join(", ")})`;
  };
  for (const name of ["card", "foreground", "muted-foreground", "selected"]) {
    const swiftName = name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
    expect(swift, `--${name} in src/ui/theme.css`).toContain(
      `static let ${swiftName} = ${color(`--${name}`)}`,
    );
  }
  for (const name of listColors) {
    expect(swift, `--list-${name} in src/ui/theme.css`).toContain(
      `"${name}": ${color(`--list-${name}`)}`,
    );
  }
  for (const icon of listIcons) expect(swift).toMatch(new RegExp(`"${icon}": "[a-z.]+"`));
  for (const file of ["Figtree-Regular.ttf", "Figtree-Bold.ttf"]) {
    expect(read("./targets/widget/Info.plist")).toContain(`<string>${file}</string>`);
    expect(read(`./targets/widget/${file}`), "The widget's copy of the app's font").toBe(
      read(`./assets/fonts/${file}`),
    );
  }
});

test("WGT-1: the widget opens a list, and quick add, through the app's own routes", () => {
  expect(read("./targets/widget/ListWidgetViews.swift")).toContain(
    `widgetURL(URL(string: "${appLink}lists/\\(list.id)"))`,
  );
  expect(read("./targets/widget/_shared/ListEntity.swift")).toContain(
    'RequestedPages.open("/lists/\\(listId)?add=1")',
  );
  expect(
    existsSync(new URL("./src/app/lists/[listId]/index.tsx", import.meta.url)),
    "The widget opens /lists/<id>; keep the list at that route or change the widget with it",
  ).toBe(true);
  const files = readdirSync(new URL("./targets/widget/", import.meta.url), { recursive: true });
  for (const file of files.map(String).filter((name) => name.endsWith(".swift"))) {
    expect(
      read(`./targets/widget/${file}`),
      `${file}: iOS refuses OpenURLIntent with the app's own scheme; open a page with RequestedPages.open from @quintal/apple instead`,
    ).not.toContain("OpenURLIntent");
  }
});

test("SIRI-1, SIRI-2: Siri's phrases are the wording's, and the app can have Siri read the lists again", () => {
  const phrases = read("./targets/widget/_shared/AppShortcuts.xcstrings");
  expect(
    phrases,
    "Run pnpm --filter @tastik/mobile widget:strings after changing a shortcut.* phrase",
  ).toBe(shortcutPhrases(wording));
  const siri = read("./targets/widget/_shared/Siri.swift");
  expect(
    phrasesInSwift(siri),
    "Each App Shortcut phrase in Siri.swift is an English shortcut.* phrase from @tastik/i18n, so Siri finds its Portuguese",
  ).toEqual(Object.keys(JSON.parse(phrases).strings).sort());
  expect(siri).toContain(`@objc(${appShortcuts})`);
  expect(
    siri,
    "The widget must not have Siri's actions, or iOS runs them there while the app is closed and they fail",
  ).toMatch(/^(\/\/.*\n)*#if canImport\(ExpoModulesCore\)[\s\S]*#endif\n$/);
  expect(siri).toContain('RequestedPages.open("/lists/\\(target.id)")');
});

test("SIRI-3: every text the shared Siri code and Tastik's Swift ask for is in the wording", () => {
  const shared = new URL("../../../packages/apple/ios/Kit/Sources/Siri.swift", import.meta.url);
  const files = readdirSync(new URL("./targets/widget/", import.meta.url), { recursive: true });
  const swift = [
    readFileSync(shared, "utf8"),
    ...files
      .map(String)
      .filter((name) => name.endsWith(".swift"))
      .map((name) => read(`./targets/widget/${name}`)),
  ].join("\n");
  const asked = [...swift.matchAll(/"((?:widget|siri)\.[\w.]+)"/g)].map(([, key = ""]) => key);
  expect(asked.filter((key) => !(key in wording.en))).toEqual([]);
});

import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { appleAppIds } from "../release/apple-app-ids.ts";
import type { PhoneApp } from "../release/eas-profile.ts";
import { introspectExpoConfig } from "./expo-config.ts";
import { permissionReasons, untranslatedPermissionReasons } from "./ios-permission-reasons.ts";

interface PhoneConfig {
  readonly plugins?: readonly unknown[];
  readonly ios?: {
    readonly bundleIdentifier?: string;
    readonly entitlements?: Readonly<Record<string, unknown>>;
  };
}

interface TestedPhone {
  readonly mobile: URL;
  readonly config: PhoneConfig;
}

interface TestedWidget extends TestedPhone {
  readonly app: PhoneApp;
  /** What the widget folder's string catalogs should hold, written from the app's wording. */
  readonly strings: {
    readonly "Localizable.xcstrings": string;
    readonly "AppShortcuts.xcstrings": string;
  };
  /** The Objective-C name @quintal/apple asks to have Siri read the app's shortcuts again. */
  readonly shortcuts: string;
}

export function pluginOptions(config: PhoneConfig, name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name);
  if (!Array.isArray(plugin)) throw new Error(`app.config.ts has no ${name} plugin.`);
  return plugin[1] as Record<string, unknown>;
}

function phrasesInSwift(swift: string) {
  return [...swift.matchAll(/^\s+"(.*\\\(\.applicationName\).*)",?$/gm)]
    .map(([, phrase = ""]) =>
      phrase
        .replace(/\\\(\\\.\$(\w+)\)/g, "${$1}")
        .replace("\\(.applicationName)", "${applicationName}"),
    )
    .sort();
}

const onlyInTheApp = /^#if canImport\(ExpoModulesCore\) \|\| CHECK_APP_SWIFT$.*?^#endif$/gms;

/** The actions a Swift file gives the widget that open the app or that Siri offers. */
export function actionsInWidget(swift: string, siri: readonly string[]) {
  return [...swift.replace(onlyInTheApp, "").matchAll(/struct (\w+): ([\w, ]+)/g)]
    .filter(([, name = "", kinds = ""]) => /\bOpenIntent\b/.test(kinds) || siri.includes(name))
    .map(([, name]) => name);
}

/** The test every phone app's own app.config.spec.ts runs. */
export function phonePermissionTests(mobile: URL) {
  test("an iPhone in Brazilian Portuguese asks for every permission in Portuguese, and one in English asks in English", () => {
    const introspected = introspectExpoConfig(mobile);
    expect(Object.keys(permissionReasons(introspected.ios?.infoPlist))).toContain(
      "NSCameraUsageDescription",
    );
    expect(untranslatedPermissionReasons(introspected, "pt-BR")).toEqual([]);
    expect(introspected.ios?.infoPlist).toMatchObject({
      CFBundleAllowMixedLocalizations: true,
      CFBundleLocalizations: ["en", "pt-BR"],
    });
  });
}

/** The tests of a phone app in the stores. What only one app sets up stays in its own spec. */
export function phoneConfigTests({
  mobile,
  config,
  siriNames,
}: TestedPhone & { readonly siriNames: readonly string[] }) {
  phonePermissionTests(mobile);

  test("Siri knows the app by the names it hears instead of its own", () => {
    expect(introspectExpoConfig(mobile).ios?.infoPlist).toMatchObject({
      INAlternativeAppNames: siriNames.map((name) => ({ INAlternativeAppName: name })),
    });
    expect(siriNames.length, "Apple reads up to three").toBeLessThanOrEqual(3);
  });

  test("the native app can sign in with Apple and return from Google's sign-in", () => {
    expect(config.plugins).toContain("expo-apple-authentication");
    expect(pluginOptions(config, "@react-native-google-signin/google-signin").iosUrlScheme).toMatch(
      /^com\.googleusercontent\.apps\.[\w-]+$/,
    );
  });
}

/** The tests of a phone app that has a widget. */
export function phoneWidgetTests({ app, mobile, config, strings, shortcuts }: TestedWidget) {
  const widget = new URL("targets/widget/", mobile);
  const read = (path: string) => readFileSync(new URL(path, widget), "utf8");

  test("the widget takes the old widget's bundle ID and shares the app's App Group and session", () => {
    const target = JSON.parse(read("expo-target.config.json")) as {
      type: string;
      bundleIdentifier: string;
      entitlements: Record<string, unknown>;
    };
    expect(config.plugins).toContain("@bacons/apple-targets");
    expect(target.type).toBe("widget");
    expect(
      appleAppIds[app].extensions.map(({ bundleIdentifier }) => bundleIdentifier),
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
  });

  test("the widget and Siri say what the app's wording says, in both languages", () => {
    for (const [file, text] of Object.entries(strings))
      expect(
        read(`_shared/${file}`),
        `Run pnpm --filter @${app}/mobile widget:strings after changing a widget.*, siri.* or shortcut.* text. ${file} lives in _shared, so the actions the app runs for Siri find it too`,
      ).toBe(text);
    const siri = read("_shared/Siri.swift");
    expect(
      phrasesInSwift(siri),
      `Each App Shortcut phrase in Siri.swift is an English shortcut.* phrase from @${app}/i18n, so Siri finds its Portuguese`,
    ).toEqual(Object.keys(JSON.parse(strings["AppShortcuts.xcstrings"]).strings).sort());
    expect(siri).toContain(`@objc(${shortcuts})`);
  });

  test("the widget opens the app's pages through its router, and Siri's actions run only in the app", () => {
    const actions = [...read("_shared/Siri.swift").matchAll(/intent: (\w+)\(/g)].map(
      ([, action]) => action ?? "",
    );
    const files = readdirSync(widget, { recursive: true }).map(String);
    for (const file of files.filter((name) => name.endsWith(".swift"))) {
      const swift = read(file);
      expect(
        swift,
        `${file}: iOS refuses OpenURLIntent with the app's own scheme ("launch is prohibited"); open a page with RequestedPages.open from @quintal/apple instead`,
      ).not.toContain("OpenURLIntent");
      expect(
        actionsInWidget(swift, actions),
        `${file}: iOS runs an action the widget also has inside the widget while the app is closed, so the page never opens. Move these to _shared/Siri.swift, inside its #if`,
      ).toEqual([]);
    }
  });
}

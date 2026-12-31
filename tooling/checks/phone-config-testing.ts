import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import { appleAppIdFor, appleAppIds } from "../release/apple-app-ids.ts";
import { readEasJson, type PhoneApp } from "../release/eas-profile.ts";
import { introspectExpoConfig } from "./expo-config.ts";
import { permissionReasons, untranslatedPermissionReasons } from "./ios-permission-reasons.ts";

interface PhoneConfig {
  readonly name?: string;
  readonly scheme?: unknown;
  readonly plugins?: readonly unknown[];
  readonly ios?: {
    readonly bundleIdentifier?: string;
    readonly entitlements?: Readonly<Record<string, unknown>>;
  };
  readonly android?: { readonly package?: string };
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

/** What Production and Dev each have of their own, so nothing in one reaches the other. */
interface PhoneIdentity {
  readonly name: string;
  readonly appGroup: string;
}

interface TwoPhoneApps {
  readonly app: PhoneApp;
  readonly mobile: URL;
  readonly production: PhoneIdentity;
  readonly development: PhoneIdentity;
  /** The links and the Apple names the product's servers know its two apps by. */
  readonly schemes: Readonly<Record<"production" | "development", string>>;
  readonly appleAppIds: Readonly<Record<"production" | "development", string>>;
}

interface LoadedIdentity {
  readonly appleTeamId: string;
  readonly bundleId: string;
  readonly appGroup: string;
  readonly appLink: string;
}

type SiriNames = Readonly<
  Record<"production" | "development", { readonly alternativeAppNames: readonly string[] }>
>;

/** The tests of a product whose Dev app installs beside the one people use. */
export function twoPhoneAppsTests({ app, mobile, ...product }: TwoPhoneApps) {
  const load = (file: string) => import(new URL(file, mobile).href) as Promise<unknown>;
  const { build } = readEasJson(mobile);
  const variables = `EXPO_PUBLIC_${app.toUpperCase()}`;
  const widget = JSON.parse(
    readFileSync(new URL("targets/widget/expo-target.config.json", mobile), "utf8"),
  ) as { bundleIdentifier: string };

  describe("Production and Dev on one phone", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    test.each(["local", "production", "development"])(
      "%s installs with its own app and widget identity",
      async (profile) => {
        for (const [name, value] of Object.entries(build[profile]?.env ?? {}))
          vi.stubEnv(name, value);
        const environment = profile === "development" ? "development" : "production";
        const { default: config } = (await load("app.config.ts")) as { default: PhoneConfig };
        const { appleTeamId, bundleId, appGroup, appLink } = (await load(
          "identity.ts",
        )) as LoadedIdentity;
        const registration = appleAppIdFor(app, profile);
        expect({ name: config.name, appGroup }).toEqual(product[environment]);
        expect(config.scheme, "The server trusts the scheme, so sign-in works from this app").toBe(
          product.schemes[environment],
        );
        expect(appLink).toBe(`${product.schemes[environment]}://`);
        expect(bundleId).toBe(registration.bundleIdentifier);
        expect(config.ios?.bundleIdentifier).toBe(bundleId);
        expect(config.android?.package).toBe(bundleId);
        expect(product.appleAppIds[environment]).toBe(`${appleTeamId}.${bundleId}`);
        expect(config.ios?.entitlements?.["com.apple.security.application-groups"]).toEqual([
          appGroup,
        ]);
        expect(registration.extensions[0]?.bundleIdentifier).toBe(
          bundleId + widget.bundleIdentifier,
        );
      },
    );

    test("Siri never takes to Dev what someone asks of the app people use, because each answers to its own names", async () => {
      const { default: identity } = (await load("identity.json")) as { default: SiriNames };
      expect(identity.development.alternativeAppNames).toEqual(
        identity.production.alternativeAppNames.map((name) => `${name} Dev`),
      );
    });

    test("Dev uses the development server and RevenueCat's Test Store", () => {
      expect(build.development?.env).toMatchObject({
        [`${variables}_VARIANT`]: "development",
        [`${variables}_SERVER`]: `https://dev.${app}.fabiofiorita.com`,
        EXPO_PUBLIC_REVENUECAT_KEY: expect.stringMatching(/^test_/),
        EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE: "true",
      });
    });
  });
}

const onlyInTheApp = /^#if canImport\(ExpoModulesCore\)$.*?^#endif$/gms;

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
    expect(permissionReasons(introspected.ios?.infoPlist)).not.toEqual({});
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

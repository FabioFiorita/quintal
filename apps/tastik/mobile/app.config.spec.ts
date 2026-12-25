import { existsSync, readFileSync } from "node:fs";
import { shortcutPhrases, widgetStrings } from "@quintal/apple";
import { appleAppIds, appLink, phoneSchemes, webCredentialHosts } from "@tastik/contracts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, test } from "vitest";
import { phoneConfigTests, pluginOptions } from "../../../tooling/checks/phone-config-testing.ts";
import appGroup from "./app-group.json" with { type: "json" };
import config, { dictationPermissions } from "./app.config.ts";
import { wording } from "@tastik/i18n";
import { appStoreUrl } from "@tastik/i18n/site";
import { appShortcuts } from "./src/features/widgets/shortcuts.ts";
import { sessionKey } from "./src/session-key.ts";

phoneConfigTests({
  app: "tastik",
  mobile: new URL("./", import.meta.url),
  config,
  strings: {
    "Localizable.xcstrings": widgetStrings(wording),
    "AppShortcuts.xcstrings": shortcutPhrases(wording),
  },
  shortcuts: appShortcuts,
});

test("every phone build is the one store app, so sign-in, purchases and pushes need one setup", () => {
  expect(config.ios?.bundleIdentifier).toBe("com.fabiofiorita.Tastik");
  expect(config.android?.package).toBe("com.fabiofiorita.Tastik");
  expect(phoneSchemes, "The server trusts the phone's scheme, so sign-in works from it").toEqual([
    config.scheme,
  ]);
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
});

test("dictation can ask for the microphone and speech recognition on both phones", () => {
  expect(pluginOptions(config, "expo-speech-recognition")).toEqual(dictationPermissions);
  expect(
    pluginOptions(config, "expo-image-picker").microphonePermission,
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

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("WGT-1: the list widget replaces the old app's widget and reads the app's App Group and session", () => {
  const shared = read("./targets/widget/_shared/Tastik.swift");
  expect(shared).toContain(`static let appGroup = "${appGroup.id}"`);
  expect(shared).toContain(`static let sessionKey = "${sessionKey}"`);
  expect(
    read("./targets/widget/TastikListWidget.swift"),
    "The kind, the setting's type and its parameter are the old app's, so a widget already on a Home Screen stays",
  ).toMatch(
    /struct SelectWidgetListIntent: [\s\S]*var list: TastikListEntity\?[\s\S]*kind: "TastikListWidget"/,
  );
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
});

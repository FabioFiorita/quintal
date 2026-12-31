import { existsSync, readFileSync } from "node:fs";
import { shortcutPhrases, widgetStrings } from "@quintal/apple";
import { appleAppIds, appSchemes, webCredentialHosts } from "@tastik/contracts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, test } from "vitest";
import {
  phoneConfigTests,
  phoneWidgetTests,
  twoPhoneAppsTests,
} from "../../../tooling/checks/phone-config-testing.ts";
import config from "./app.config.ts";
import { wording } from "@tastik/i18n";
import { appStoreUrl } from "@tastik/i18n/site";
import identity from "./identity.json" with { type: "json" };
import { appGroup } from "./identity.ts";
import { appShortcuts } from "./src/features/widgets/shortcuts.ts";
import { sessionKey } from "./src/session-key.ts";

const mobile = new URL("./", import.meta.url);

phoneConfigTests({ mobile, config, siriNames: ["Tastic", "Tástik"] });
phoneWidgetTests({
  app: "tastik",
  mobile,
  config,
  strings: {
    "Localizable.xcstrings": widgetStrings(wording),
    "AppShortcuts.xcstrings": shortcutPhrases(wording),
  },
  shortcuts: appShortcuts,
});

twoPhoneAppsTests({
  app: "tastik",
  mobile,
  production: {
    name: "Tastik",
    appGroup: "group.com.fabiofiorita.tastik",
  },
  development: {
    name: "Tastik Dev",
    appGroup: "group.com.fabiofiorita.tastik.dev",
  },
  schemes: appSchemes,
  appleAppIds,
});

test("Siri never takes what someone asks Tastik to Tastik Dev, because each answers to its own names", () => {
  const { production, development } = identity;
  expect(development.alternativeAppNames).toEqual(
    production.alternativeAppNames.map((name) => `${name} Dev`),
  );
});

test("the store build has the version people see and its App Store page", () => {
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
});

test("the app asks both servers for saved logins and list links, and each server names only its own app", () => {
  expect(config.ios?.associatedDomains).toEqual([
    ...webCredentialHosts.map((host) => `webcredentials:${host}`),
    ...webCredentialHosts.map((host) => `applinks:${host}`),
  ]);
});

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("WGT-1: the list widget replaces the old app's widget and reads the app's App Group and session", () => {
  const shared = read("./targets/widget/_shared/Tastik.swift");
  expect(shared).toContain(`hasPrefix("com.fabiofiorita.tastik.dev")`);
  expect(shared).toContain(`isDev ? "group.com.fabiofiorita.tastik.dev" : "${appGroup}"`);
  expect(shared).toContain(`static let sessionKey = "${sessionKey}"`);
  expect(
    read("./targets/widget/TastikListWidget.swift"),
    "The kind, the setting's type and its parameter are the old app's, so a widget already on a Home Screen stays",
  ).toMatch(
    /struct SelectWidgetListIntent: [\s\S]*var list: TastikListEntity\?[\s\S]*kind: "TastikListWidget"/,
  );
});

test("WGT-1: the widget opens a list, and quick add, through the app's own routes", () => {
  expect(read("./targets/widget/_shared/Tastik.swift")).toContain(
    `static let scheme = isDev ? "${appSchemes.development}" : "${appSchemes.production}"`,
  );
  expect(read("./targets/widget/ListWidgetViews.swift")).toContain(
    'widgetURL(URL(string: "\\(Tastik.scheme)://lists/\\(list.id)"))',
  );
  expect(read("./targets/widget/_shared/ListEntity.swift")).toContain(
    'RequestedPages.open("/lists/\\(listId)?add=1")',
  );
  expect(
    existsSync(new URL("./src/app/lists/[listId]/index.tsx", import.meta.url)),
    "The widget opens /lists/<id>; keep the list at that route or change the widget with it",
  ).toBe(true);
});

import { accountServers, appleAppIds, appSchemes } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { appStoreUrl } from "@porcelain/i18n/site";
import { expect, test } from "vitest";
import { phonePermissionTests } from "../../../tooling/checks/phone-config-testing.ts";
import config from "./app.config.ts";
import identity from "./identity.json" with { type: "json" };

phonePermissionTests(new URL("./", import.meta.url));

test("the server trusts both phone apps, and the store's one is the app its page offers", () => {
  expect(appSchemes, "Sign-in works from an app whose scheme the server trusts").toEqual({
    production: identity.production.scheme,
    development: identity.development.scheme,
  });
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
});

test("iOS opens each server's review links in the app that uses that server", () => {
  expect(appleAppIds.production).toBe(`${config.ios?.appleTeamId}.${config.ios?.bundleIdentifier}`);
  expect(config.ios?.associatedDomains).toEqual([
    `applinks:${new URL(accountServers.production).host}`,
  ]);
});

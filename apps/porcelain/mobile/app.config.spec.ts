import { accountServers, appIds, appleAppIds, appSchemes, appWebPaths } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { appStoreUrl, playStoreUrl } from "@porcelain/i18n/site";
import { expect, test } from "vitest";
import { phonePermissionTests } from "../../../tooling/checks/phone-config-testing.ts";
import config from "./app.config.ts";
import identity from "./identity.json" with { type: "json" };

phonePermissionTests(new URL("./", import.meta.url));

test("the server trusts both phone apps, and the store's one is the app its page offers", () => {
  expect(appSchemes, "Sign-in works from an app whose scheme the server trusts").toEqual({
    production: identity.production.scheme,
    preview: identity.preview.scheme,
  });
  expect(config.version).toBe(appVersion.version);
  expect(config.ios?.appStoreUrl).toBe(appStoreUrl);
  expect(config.android?.playStoreUrl).toBe(playStoreUrl);
});

test("iOS asks each server which app opens its review links", () => {
  expect(appleAppIds.production).toBe(`${config.ios?.appleTeamId}.${config.ios?.bundleIdentifier}`);
  expect(config.ios?.associatedDomains).toEqual(
    Object.values(accountServers).map((server) => `applinks:${new URL(server).host}`),
  );
});

test("Android opens the same review links, on the server whose page names this app", () => {
  expect(config.android?.package).toBe(appIds.production);
  expect(config.android?.intentFilters).toEqual([
    expect.objectContaining({
      autoVerify: true,
      data: appWebPaths.map((path) => ({
        scheme: "https",
        host: new URL(accountServers.production).host,
        pathPrefix: path.replace("?*", ""),
      })),
    }),
  ]);
});

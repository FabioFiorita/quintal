import { describe, expect, test } from "vitest";
import { appsOpeningLink } from "../../testing/apple-app-site-association.ts";
import { appleAppSiteAssociation } from "./apple-app-site-association.ts";

const appIds = ["TEAM.com.example.app"];

describe("the app association", () => {
  test("a product that claims no web links only shares sign-ins with the site", () => {
    expect(appleAppSiteAssociation({ appIds })).toEqual({ webcredentials: { apps: appIds } });
    expect(appleAppSiteAssociation({ appIds, appLinkPaths: [] })).toEqual({
      webcredentials: { apps: appIds },
    });
  });

  test("a product's web links open its app on exactly the paths it names", () => {
    const association = appleAppSiteAssociation({
      appIds,
      appLinkPaths: ["/app", "/app/lists/?*"],
    });
    expect(association).toEqual({
      webcredentials: { apps: appIds },
      applinks: {
        details: [{ appIDs: appIds, components: [{ "/": "/app" }, { "/": "/app/lists/?*" }] }],
      },
    });
    expect(appsOpeningLink(association, "https://example.com/app")).toEqual(appIds);
    expect(appsOpeningLink(association, "https://example.com/app/lists/abc?x=1")).toEqual(appIds);
    expect(appsOpeningLink(association, "https://example.com/app/")).toEqual([]);
    expect(appsOpeningLink(association, "https://example.com/app/lists/")).toEqual([]);
    expect(appsOpeningLink(association, "https://example.com/app/account")).toEqual([]);
  });

  test("the check reads * as Apple does, across slashes, so a claim can't hide a deeper path", () => {
    const association = appleAppSiteAssociation({ appIds, appLinkPaths: ["/app/*"] });
    expect(appsOpeningLink(association, "https://example.com/app/account/billing")).toEqual(appIds);
  });
});

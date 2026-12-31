import { expect, test } from "vitest";
import { appleAppIdFor, appleAppIds, declaredEntitlements } from "../release/apple-app-ids.ts";
import { entitlementProblems } from "./ios-entitlements.ts";

const tastik = appleAppIds.tastik;
const declared = declaredEntitlements(tastik);
const where = "The development iOS build of tastik";

test("names an App Group the build lost and a value that changed", () => {
  const {
    "com.apple.security.application-groups": _group,
    "com.apple.developer.associated-domains": _domains,
    ...rest
  } = declared;
  expect(
    entitlementProblems(
      where,
      { ...rest, "com.apple.developer.associated-domains": ["webcredentials:example.com"] },
      tastik,
    ),
  ).toEqual([
    `${where} declares com.apple.developer.associated-domains as ["webcredentials:example.com"], but tooling/release/apple-app-ids.ts lists ["webcredentials:tastik.fabiofiorita.com","webcredentials:dev.tastik.fabiofiorita.com","applinks:tastik.fabiofiorita.com","applinks:dev.tastik.fabiofiorita.com"].`,
    `${where} doesn't declare com.apple.security.application-groups, which tooling/release/apple-app-ids.ts lists.`,
  ]);
});

test("refuses iCloud with the reason the App ID keeps it undeclared, and an unlisted entitlement", () => {
  const problems = entitlementProblems(
    where,
    {
      ...declared,
      "com.apple.developer.icloud-container-identifiers": [
        "iCloud.FabioFiorita.TastikCloudContainer",
      ],
      "com.apple.developer.healthkit": true,
    },
    tastik,
  );
  expect(problems).toEqual([
    expect.stringContaining(
      "declares com.apple.developer.icloud-container-identifiers (ICLOUD), which the com.fabiofiorita.Tastik App ID holds but this build deliberately doesn't declare: The old Swift app kept its data in this iCloud container.",
    ),
    `${where} declares com.apple.developer.healthkit, which tooling/release/apple-app-ids.ts doesn't list, so the com.fabiofiorita.Tastik App ID may not hold it.`,
  ]);
});

test("REM-8: only the production build of Capshug declares critical alerts", () => {
  const capshug = appleAppIds.capshug;
  const critical = "com.apple.developer.usernotifications.critical-alerts";
  const production = declaredEntitlements(capshug, "production");
  const developmentId = appleAppIdFor("capshug", "development");
  const development = declaredEntitlements(developmentId, "development");
  const group = "com.apple.security.application-groups";
  expect(production[critical]).toBe(true);
  expect(developmentId.capabilities).not.toHaveProperty("CRITICAL_ALERTS");
  expect(development[group]).toEqual(["group.com.fabiofiorita.capshug.preview"]);
  expect(entitlementProblems("production", production, capshug, "production")).toEqual([]);
  expect(entitlementProblems("development", development, developmentId, "development")).toEqual([]);
  expect(entitlementProblems("development", production, developmentId, "development")).toEqual([
    expect.stringContaining(group),
    expect.stringContaining(critical),
  ]);
  expect(entitlementProblems("production", development, capshug, "production")).toEqual([
    expect.stringContaining(group),
    expect.stringContaining(critical),
  ]);
});

import { expect, test } from "vitest";
import { appleAppIdFor, appleAppIds, declaredEntitlements } from "../release/apple-app-ids.ts";
import { entitlementProblems, withDecision } from "./ios-entitlements.ts";

const tastik = appleAppIds.tastik;
const declared = declaredEntitlements(tastik);
const where = "The preview iOS build of tastik";

test("passes a build that declares exactly what the App ID's list says", () => {
  expect(entitlementProblems(where, { ...declared }, tastik)).toEqual([]);
});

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
    `${where} doesn't declare com.apple.security.application-groups, which tooling/release/apple-app-ids.ts lists.`,
    `${where} declares com.apple.developer.associated-domains as ["webcredentials:example.com"], but tooling/release/apple-app-ids.ts lists ["webcredentials:tastik.fabiofiorita.com","webcredentials:dev.tastik.fabiofiorita.com","applinks:tastik.fabiofiorita.com","applinks:dev.tastik.fabiofiorita.com"].`,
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
  const previewId = appleAppIdFor("capshug", "preview");
  const preview = declaredEntitlements(previewId, "preview");
  const group = "com.apple.security.application-groups";
  expect(production[critical]).toBe(true);
  expect(previewId.capabilities).not.toHaveProperty("CRITICAL_ALERTS");
  expect(preview[group]).toEqual(["group.com.fabiofiorita.capshug.preview"]);
  expect(entitlementProblems("production", production, capshug, "production")).toEqual([]);
  expect(entitlementProblems("preview", preview, previewId, "preview")).toEqual([]);
  expect(entitlementProblems("preview", production, previewId, "preview")).toEqual([
    expect.stringContaining(group),
    expect.stringContaining(critical),
  ]);
  expect(entitlementProblems("production", preview, capshug, "production")).toEqual([
    expect.stringContaining(group),
    expect.stringContaining(critical),
  ]);
});

test("ends a failure with the decision, the reason and the fix, once", () => {
  const problems = withDecision(["one", "two"]);
  expect(problems.slice(0, 2)).toEqual(["one", "two"]);
  expect(problems).toHaveLength(3);
  expect(problems[2]).toMatch(/capability sync off .* strip the old apps' iCloud containers/s);
  expect(problems[2]).toContain("change app.config.ts");
  expect(problems[2]).toContain("tooling/release/apple-app-ids.ts");
  expect(withDecision([])).toEqual([]);
});

test("every App ID keeps iCloud undeclared and never lists one entitlement as both", () => {
  for (const appId of Object.values(appleAppIds)) {
    const iCloud = appId.capabilities.ICLOUD;
    expect(iCloud && "entitlements" in iCloud ? iCloud.entitlements : []).toContain(
      "com.apple.developer.icloud-container-identifiers",
    );
    const declaredKeys = Object.keys(declaredEntitlements(appId));
    for (const capability of Object.values(appId.capabilities))
      if ("entitlements" in capability)
        for (const key of capability.entitlements) expect(declaredKeys).not.toContain(key);
  }
});

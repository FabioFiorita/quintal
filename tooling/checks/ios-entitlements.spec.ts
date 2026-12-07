import { expect, test } from "vitest";
import { appleAppIds } from "../release/apple-app-ids.ts";
import { entitlementProblems, withDecision } from "./ios-entitlements.ts";

const tastik = appleAppIds.tastik;
const where = "The preview iOS build of tastik";

test("passes a build that declares exactly what the App ID's list says", () => {
  expect(entitlementProblems(where, { ...tastik.declares }, tastik)).toEqual([]);
});

test("names an App Group the build lost and a value that changed", () => {
  const {
    "com.apple.security.application-groups": _group,
    "com.apple.developer.associated-domains": _domains,
    ...rest
  } = tastik.declares;
  expect(
    entitlementProblems(
      where,
      { ...rest, "com.apple.developer.associated-domains": ["webcredentials:example.com"] },
      tastik,
    ),
  ).toEqual([
    `${where} doesn't declare com.apple.security.application-groups, which tooling/release/apple-app-ids.ts lists.`,
    `${where} declares com.apple.developer.associated-domains as ["webcredentials:example.com"], but tooling/release/apple-app-ids.ts lists ["webcredentials:tastik.fabiofiorita.com","webcredentials:dev.tastik.fabiofiorita.com"].`,
  ]);
});

test("refuses iCloud with the reason the App ID keeps it undeclared, and an unlisted entitlement", () => {
  const problems = entitlementProblems(
    where,
    {
      ...tastik.declares,
      "com.apple.developer.icloud-container-identifiers": [
        "iCloud.FabioFiorita.TastikCloudContainer",
      ],
      "com.apple.developer.healthkit": true,
    },
    tastik,
  );
  expect(problems).toEqual([
    expect.stringContaining(
      "declares com.apple.developer.icloud-container-identifiers (iCloud), which the com.fabiofiorita.Tastik App ID holds but builds deliberately don't declare: The old Swift app kept its data in this iCloud container.",
    ),
    `${where} declares com.apple.developer.healthkit, which tooling/release/apple-app-ids.ts doesn't list.`,
  ]);
});

test("ends a failure with the decision, the reason and the fix, once", () => {
  const problems = withDecision(["one", "two"]);
  expect(problems.slice(0, 2)).toEqual(["one", "two"]);
  expect(problems).toHaveLength(3);
  expect(problems[2]).toMatch(/capability sync off .* strip the old apps' iCloud containers/s);
  expect(problems[2]).toContain("change app.config.ts");
  expect(withDecision([])).toEqual([]);
});

test("every App ID keeps iCloud undeclared and never lists one entitlement as both", () => {
  for (const appId of Object.values(appleAppIds)) {
    const iCloud = appId.holdsUndeclared.find(({ capability }) => capability === "iCloud");
    expect(iCloud?.entitlements).toContain("com.apple.developer.icloud-container-identifiers");
    for (const { entitlements } of appId.holdsUndeclared)
      for (const key of entitlements) expect(appId.declares).not.toHaveProperty(key);
    for (const { entitlement } of appId.missingFromAppId)
      expect(appId.declares).toHaveProperty(entitlement);
  }
});

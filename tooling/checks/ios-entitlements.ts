import { isDeepStrictEqual } from "node:util";
import { appleAppIds, declaredEntitlements, type AppleAppId } from "../release/apple-app-ids.ts";
import { readEasJson, type PhoneApp } from "../release/eas-profile.ts";
import { introspectExpoConfig } from "./ios-permission-reasons.ts";

const list = "tooling/release/apple-app-ids.ts";

export const capabilitySyncDecision = `iOS builds and credentials run with EAS capability sync off (EXPO_NO_CAPABILITY_SYNC=1, set by \`pnpm build:ios\` and \`pnpm credentials:ios\`), and the owner manages each App ID's capabilities by hand in the Apple Developer portal. A synced build or credentials setup turns off every capability the App ID holds that the build doesn't declare, which would strip the old apps' iCloud containers; with sync off, nothing turns on what a build declares, so a build that declares what the App ID lacks fails to sign. ${list} records what each build declares and what each App ID holds.`;

const fix = `To change what a build declares, change app.config.ts (or the config plugin that adds the entitlement) and ${list} in the same change. A capability the App ID doesn't hold yet waits for the owner to enable it in the Apple Developer portal before the next build; then add it to ${list} under its App Store Connect capability type.`;

/** Resolves a build's iOS entitlements as eas-cli does: `expo config --type introspect` with the build profile's env and no .env files. */
export function resolveIosEntitlements(
  mobile: URL,
  profileEnv: Readonly<Record<string, string>>,
): Record<string, unknown> {
  return (
    introspectExpoConfig(mobile, { ...profileEnv, EXPO_NO_DOTENV: "1" }).ios?.entitlements ?? {}
  );
}

function entitlementsOf(capability: AppleAppId["capabilities"][string]) {
  return "entitlements" in capability ? capability.entitlements : Object.keys(capability.declares);
}

/** Compares what a build of `profile` resolves with what tooling/release/apple-app-ids.ts lists for it. */
export function entitlementProblems(
  where: string,
  actual: Readonly<Record<string, unknown>>,
  appId: AppleAppId,
  profile?: string,
): string[] {
  const declared = declaredEntitlements(appId, profile);
  const problems: string[] = [];
  for (const [key, expected] of Object.entries(declared)) {
    if (!(key in actual)) problems.push(`${where} doesn't declare ${key}, which ${list} lists.`);
    else if (!isDeepStrictEqual(actual[key], expected))
      problems.push(
        `${where} declares ${key} as ${JSON.stringify(actual[key])}, but ${list} lists ${JSON.stringify(expected)}.`,
      );
  }
  for (const key of Object.keys(actual).filter((name) => !(name in declared))) {
    const held = Object.entries(appId.capabilities).find(([, capability]) =>
      entitlementsOf(capability).includes(key),
    );
    problems.push(
      held
        ? `${where} declares ${key} (${held[0]}), which the ${appId.bundleIdentifier} App ID holds but this build deliberately doesn't declare: ${held[1].reason ?? ""}`
        : `${where} declares ${key}, which ${list} doesn't list, so the ${appId.bundleIdentifier} App ID may not hold it.`,
    );
  }
  return problems;
}

export function withDecision(problems: readonly string[]): string[] {
  return problems.length ? [...problems, `${capabilitySyncDecision}\n${fix}`] : [];
}

/** Compares every build profile in the app's eas.json, or only `profile` when it is given. */
export function iosEntitlementMismatches(app: PhoneApp, mobile: URL, profile?: string): string[] {
  return Object.entries(readEasJson(mobile).build)
    .filter(([name]) => profile === undefined || name === profile)
    .flatMap(([name, { env }]) =>
      entitlementProblems(
        `The ${name} iOS build of ${app}`,
        resolveIosEntitlements(mobile, env ?? {}),
        appleAppIds[app],
        name,
      ),
    );
}

export function iosEntitlementProblems(app: PhoneApp, mobile: URL): string[] {
  return withDecision(iosEntitlementMismatches(app, mobile));
}

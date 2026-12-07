import { spawnSync } from "node:child_process";
import { iosEntitlementMismatches, withDecision } from "../checks/ios-entitlements.ts";
import { appleAppIds, type AppleAppId } from "./apple-app-ids.ts";
import { phoneApps, readEasJson, type EasJson, type PhoneApp } from "./eas-profile.ts";

/**
 * The one way to start an iOS build. eas-cli reads EXPO_NO_CAPABILITY_SYNC once, when it loads,
 * from the environment of the machine that starts the build; an `env` block in eas.json only
 * reaches the config and the cloud builder, so it can't turn the sync off.
 */
export const noCapabilitySync = { EXPO_NO_CAPABILITY_SYNC: "1" } as const;

export interface BuildOptions {
  readonly app: PhoneApp;
  readonly profile: string;
  readonly easArgs: readonly string[];
}

const usage =
  "Usage: node tooling/release/build.ts --app <tastik|capshug> --profile <development|preview|production> [options for EAS Build, such as --no-wait]";

const ownedByScript = ["--platform", "-p", "--profile", "-e"];

export function parseBuildArgs(argv: readonly string[]): BuildOptions {
  let app: string | undefined;
  let profile: string | undefined;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    const value = () => inline ?? argv[++index];
    if (flag === "--app") app = value();
    else if (flag === "--profile" && profile === undefined) profile = value();
    else if (ownedByScript.includes(flag))
      throw new Error(
        `${flag} is set by this script: it builds iOS only, since Android doesn't ship, with the profile named once by --profile. ${usage}`,
      );
    else easArgs.push(argument);
  }
  if (!phoneApps.includes(app as PhoneApp))
    throw new Error(`Name the app with --app ${phoneApps.join(" or ")}. ${usage}`);
  if (!profile) throw new Error(`Name the build profile with --profile. ${usage}`);
  return { app: app as PhoneApp, profile, easArgs };
}

export function missingFromAppIdProblems(appId: AppleAppId): string[] {
  return appId.missingFromAppId.map(
    ({ capability, entitlement }) =>
      `The builds declare ${entitlement}, but the ${appId.bundleIdentifier} App ID doesn't hold ${capability} yet. Ask the owner to enable it in the Apple Developer portal, then remove it from missingFromAppId.`,
  );
}

export interface Run {
  (
    command: string,
    args: readonly string[],
    options: { cwd: URL; env: Record<string, string | undefined> },
  ): { status: number | null };
}

const runCommand: Run = (command, args, { cwd, env }) => ({
  status: spawnSync(command, args, { cwd, env, stdio: "inherit" }).status,
});

export function startBuild(
  options: BuildOptions,
  {
    mobile,
    eas,
    shell,
    entitlementMismatches = () => iosEntitlementMismatches(options.app, mobile, options.profile),
    run = runCommand,
  }: {
    mobile: URL;
    eas: EasJson;
    shell: Readonly<Record<string, string | undefined>>;
    entitlementMismatches?: () => string[];
    run?: Run;
  },
): number {
  if (!eas.build[options.profile])
    throw new Error(
      `apps/${options.app}/mobile/eas.json has no ${options.profile} build profile. ${usage}`,
    );
  const problems = withDecision([
    ...missingFromAppIdProblems(appleAppIds[options.app]),
    ...entitlementMismatches(),
  ]);
  if (problems.length) throw new Error(problems.join("\n"));
  return (
    run("eas", ["build", "--platform", "ios", "--profile", options.profile, ...options.easArgs], {
      cwd: mobile,
      env: { ...shell, ...noCapabilitySync },
    }).status ?? 1
  );
}

if (import.meta.main) {
  try {
    const options = parseBuildArgs(process.argv.slice(2));
    const mobile = new URL(`../../apps/${options.app}/mobile/`, import.meta.url);
    process.exitCode = startBuild(options, {
      mobile,
      eas: readEasJson(mobile),
      shell: process.env,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

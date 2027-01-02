import { spawnSync } from "node:child_process";
import { iosEntitlementMismatches, withDecision } from "../checks/ios-entitlements.ts";
import { iosReleaseBuild, iosUpdateProblems } from "../checks/ios-update.ts";
import { readEasJson, type EasJson } from "./eas-profile.ts";
import { phonePlatform, products, type PhonePlatform, type Product } from "./products.ts";
import { storeVersionProblems } from "./store-version.ts";

export const noCapabilitySync = { EXPO_NO_CAPABILITY_SYNC: "1" } as const;

export interface BuildOptions {
  readonly app: Product;
  readonly platform: PhonePlatform;
  readonly profile: string;
  readonly easArgs: readonly string[];
}

const usage = `Usage: node tooling/release/build.ts --app <${products.join("|")}> --profile <local|preview|production> [--platform android] [options for EAS Build, such as --no-wait]`;

const ownedByScript = ["-p", "--profile", "-e"];

export function parseBuildArgs(argv: readonly string[]): BuildOptions {
  let app: string | undefined;
  let platform: string | undefined;
  let profile: string | undefined;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    const value = () => inline ?? argv[++index];
    if (flag === "--app") app = value();
    else if (flag === "--platform") platform = value();
    else if (flag === "--profile" && profile === undefined) profile = value();
    else if (ownedByScript.includes(flag))
      throw new Error(
        `${flag} is set by this script: it builds the phone named by --platform, with the profile named once by --profile. ${usage}`,
      );
    else easArgs.push(argument);
  }
  if (!products.includes(app as Product))
    throw new Error(`Name the app with --app ${products.join(" or ")}. ${usage}`);
  if (!profile) throw new Error(`Name the build profile with --profile. ${usage}`);
  return {
    app: app as Product,
    platform: phonePlatform(app as Product, platform),
    profile,
    easArgs,
  };
}

export interface Run {
  (
    command: string,
    args: readonly string[],
    options: { cwd: URL; env: Record<string, string | undefined> },
  ): { status: number | null };
}

export const runCommand: Run = (command, args, { cwd, env }) => ({
  status: spawnSync(command, args, { cwd, env, stdio: "inherit" }).status,
});

function versionProblems({ app, profile }: BuildOptions) {
  return profile === "production" ? storeVersionProblems(app) : [];
}

export function startBuild(
  options: BuildOptions,
  {
    mobile,
    eas,
    shell,
    entitlementMismatches = () => iosEntitlementMismatches(options.app, mobile, options.profile),
    updateProblems = () =>
      iosUpdateProblems(options.app, iosReleaseBuild(options.app, mobile, options.profile)),
    storeProblems = () => versionProblems(options),
    run = runCommand,
  }: {
    mobile: URL;
    eas: EasJson;
    shell: Readonly<Record<string, string | undefined>>;
    entitlementMismatches?: () => string[];
    updateProblems?: () => string[];
    storeProblems?: () => string[];
    run?: Run;
  },
): number {
  if (!eas.build[options.profile])
    throw new Error(
      `apps/${options.app}/mobile/eas.json has no ${options.profile} build profile. ${usage}`,
    );
  const problems =
    options.platform === "ios"
      ? [...withDecision(entitlementMismatches()), ...updateProblems(), ...storeProblems()]
      : [];
  if (problems.length) throw new Error(problems.join("\n"));
  return (
    run(
      "eas",
      ["build", "--platform", options.platform, "--profile", options.profile, ...options.easArgs],
      { cwd: mobile, env: { ...shell, ...noCapabilitySync } },
    ).status ?? 1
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

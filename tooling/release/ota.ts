import { verifyLocalIpa, type LocalIpa } from "./local-ipa.ts";
import { spawnSync } from "node:child_process";
import {
  phoneApps,
  previewEnvProblems,
  productionEnvProblems,
  readEasJson,
  type EasJson,
  type PhoneApp,
} from "./eas-profile.ts";

export interface OtaOptions {
  readonly localIpa?: LocalIpa;
  readonly app: PhoneApp;
  readonly channel: string;
  readonly skipFingerprintCheck: boolean;
  readonly ownerApprovedProduction: boolean;
  readonly easArgs: readonly string[];
}

const usage =
  "Usage: node tooling/release/ota.ts --app <tastik|capshug> --channel <preview|production> [--skip-fingerprint-check | --local-ipa <path> --build-number <number> --ipa-sha256 <digest>] [--owner-approved-production] [eas update options, such as --message]";

const ownedByScript = ["--channel", "--branch", "--environment", "--platform", "-p"];

export function parseOtaArgs(argv: readonly string[]): OtaOptions {
  let path, build, sha256;
  let app: string | undefined;
  let channel: string | undefined;
  let skipFingerprintCheck = false;
  let ownerApprovedProduction = false;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    const value = () => inline ?? argv[++index];
    if (flag === "--local-ipa") path = value() ?? "";
    else if (flag === "--build-number") build = value() ?? "";
    else if (flag === "--ipa-sha256") sha256 = value() ?? "";
    else if (flag === "--app") app = value();
    else if (flag === "--channel") channel = value();
    else if (argument === "--skip-fingerprint-check") skipFingerprintCheck = true;
    else if (argument === "--owner-approved-production") ownerApprovedProduction = true;
    else if (ownedByScript.includes(flag))
      throw new Error(
        `${flag} is set by this script from --app and --channel, so the update reaches the builds it was checked against. ${usage}`,
      );
    else easArgs.push(argument);
  }
  if (!phoneApps.includes(app as PhoneApp))
    throw new Error(`Name the app with --app ${phoneApps.join(" or ")}. ${usage}`);
  if (!channel) throw new Error(`Name the channel with --channel. ${usage}`);
  let localIpa;
  if (path !== undefined || build !== undefined || sha256 !== undefined) {
    if (!path || !build || !/^\d+$/.test(build) || !sha256 || !/^[a-f0-9]{64}$/.test(sha256))
      throw new Error(
        "Supply --local-ipa, --build-number and --ipa-sha256 from the upload record.",
      );
    if (skipFingerprintCheck || channel !== "production")
      throw new Error(
        "Local IPA verification requires production and cannot skip the fingerprint check.",
      );
    if (
      easArgs.length &&
      (easArgs.length !== 2 || easArgs[0] !== "--message" || easArgs[1]?.startsWith("-"))
    )
      throw new Error("Only --message is supported with a local IPA.");
    localIpa = { path, build, sha256 };
  }
  return {
    ...(localIpa ? { localIpa } : {}),
    app: app as PhoneApp,
    channel,
    skipFingerprintCheck,
    ownerApprovedProduction,
    easArgs,
  };
}

export function updateEnv(
  options: Pick<OtaOptions, "app" | "channel" | "ownerApprovedProduction">,
  eas: EasJson,
  shell: Readonly<Record<string, string | undefined>>,
): { env: Record<string, string | undefined>; problems: string[] } {
  if (options.channel === "production" && !options.ownerApprovedProduction)
    return {
      env: {},
      problems: [
        "An update to the production channel reaches people's phones, so it needs the owner's approval. Pass --owner-approved-production only after the owner approved this update.",
      ],
    };
  const profile = eas.build[options.channel];
  if (!profile)
    return {
      env: {},
      problems: [
        `apps/${options.app}/mobile/eas.json has no ${options.channel} build profile, so no build listens on that channel.`,
      ],
    };
  const env = { ...shell, ...profile.env, NODE_ENV: "production" };
  const problems =
    options.channel === "preview"
      ? previewEnvProblems(options.app, env)
      : options.channel === "production"
        ? productionEnvProblems(options.app, env)
        : [];
  if (profile.channel !== options.channel)
    problems.push(
      `The ${options.channel} profile in apps/${options.app}/mobile/eas.json listens on channel ${profile.channel ?? "(none)"}; set its channel to ${options.channel}.`,
    );
  return { env, problems };
}

interface ListedBuild {
  readonly runtime?: { readonly version?: string } | null;
  readonly fingerprint?: { readonly hash?: string } | null;
}

export function fingerprintProblem(
  options: Pick<OtaOptions, "app" | "channel">,
  local: string,
  builds: readonly ListedBuild[],
): string | undefined {
  const rebuild = `Build first with \`pnpm build:ios --profile ${options.channel}\` from apps/${options.app}/mobile, or pass --skip-fingerprint-check if you mean to publish for a build that hasn't been made yet.`;
  const [latest] = builds;
  if (!latest) return `No finished iOS build listens on the ${options.channel} channel. ${rebuild}`;
  const built = latest.runtime?.version ?? latest.fingerprint?.hash;
  if (built === local) return undefined;
  return `This code's native fingerprint is ${local}, but the latest iOS build on the ${options.channel} channel was made from ${built ?? "an unknown fingerprint"}. An update only reaches builds with the same fingerprint, so this one would reach no phone. ${rebuild}`;
}

export interface Run {
  (
    command: string,
    args: readonly string[],
    options: { cwd: URL; env: Record<string, string | undefined>; show?: boolean },
  ): { status: number | null; stdout: string };
}

const runCommand: Run = (command, args, { cwd, env, show }) => {
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    stdio: show ? "inherit" : ["ignore", "pipe", "inherit"],
  });
  return { status: result.status, stdout: result.stdout ?? "" };
};

function output(
  run: Run,
  command: string,
  args: readonly string[],
  cwd: URL,
  env: Record<string, string | undefined>,
) {
  const result = run(command, args, { cwd, env });
  if (result.status !== 0)
    throw new Error(`\`${command} ${args.join(" ")}\` failed with exit code ${result.status}.`);
  return result.stdout;
}

export function publishUpdate(
  options: OtaOptions,
  {
    mobile,
    eas,
    shell,
    run = runCommand,
  }: { mobile: URL; eas: EasJson; shell: Readonly<Record<string, string | undefined>>; run?: Run },
): number {
  const { env, problems } = updateEnv(options, eas, shell);
  if (problems.length) throw new Error(problems.join("\n"));
  if (!options.skipFingerprintCheck) {
    const local = (
      JSON.parse(
        output(
          run,
          "pnpm",
          ["exec", "expo-updates", "runtimeversion:resolve", "--platform", "ios"],
          mobile,
          env,
        ),
      ) as { runtimeVersion: string }
    ).runtimeVersion;
    if (options.localIpa) {
      const config = JSON.parse(
        output(run, "pnpm", ["exec", "expo", "config", "--type", "public", "--json"], mobile, env),
      );
      verifyLocalIpa(options.localIpa, config, local, options.channel);
    } else {
      const builds = JSON.parse(
        output(
          run,
          "eas",
          [
            "build:list",
            "--channel",
            options.channel,
            "--platform",
            "ios",
            "--status",
            "finished",
            "--limit",
            "1",
            "--json",
            "--non-interactive",
          ],
          mobile,
          env,
        ),
      ) as ListedBuild[];
      const problem = fingerprintProblem(options, local, builds);
      if (problem) throw new Error(problem);
    }
  }
  return (
    run(
      "eas",
      [
        "update",
        "--channel",
        options.channel,
        "--environment",
        options.channel,
        "--platform",
        "ios",
        "--non-interactive",
        ...options.easArgs,
      ],
      { cwd: mobile, env, show: true },
    ).status ?? 1
  );
}

if (import.meta.main) {
  try {
    const options = parseOtaArgs(process.argv.slice(2));
    const mobile = new URL(`../../apps/${options.app}/mobile/`, import.meta.url);
    process.exitCode = publishUpdate(options, {
      mobile,
      eas: readEasJson(mobile),
      shell: process.env,
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

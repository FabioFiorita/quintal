import { spawnSync } from "node:child_process";
import { iosTag, recordIosTag, supportedBuilds, type IosBuild } from "./app-tags.ts";
import {
  phoneApps,
  developmentEnvProblems,
  productionEnvProblems,
  readEasJson,
  type EasJson,
  type PhoneApp,
} from "./eas-profile.ts";
import { products } from "./products.ts";

export interface OtaOptions {
  readonly app: PhoneApp;
  readonly channel: string;
  readonly skipFingerprintCheck: boolean;
  readonly ownerApprovedProduction: boolean;
  readonly easArgs: readonly string[];
}

const usage = `Usage: node tooling/release/ota.ts --app <${phoneApps.join("|")}> --channel <development|production> [--skip-fingerprint-check] [--owner-approved-production] [eas update options, such as --message]`;

const ownedByScript = ["--branch", "--environment", "--platform", "-p"];

export function parseOtaArgs(argv: readonly string[]): OtaOptions {
  let app: string | undefined;
  let channel: string | undefined;
  let skipFingerprintCheck = false;
  let ownerApprovedProduction = false;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    const value = () => inline ?? argv[++index];
    if (flag === "--app") app = value();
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
  if (skipFingerprintCheck && channel === "production")
    throw new Error(
      "A production update is recorded on the build it reaches, so the check stays on.",
    );
  return {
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
    options.channel === "development"
      ? developmentEnvProblems(options.app, env)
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
  const rebuild = `Build first with \`gh workflow run dev-phone.yml --ref main -f product=${options.app}\`, or pass --skip-fingerprint-check if you mean to publish for a build that hasn't been made yet.`;
  const [latest] = builds;
  if (!latest) return `Expo has no finished iOS ${options.channel} build. ${rebuild}`;
  const built = latest.runtime?.version ?? latest.fingerprint?.hash;
  if (built === local) return undefined;
  return `This code's native fingerprint is ${local}, but the latest iOS ${options.channel} build was made from ${built ?? "an unknown fingerprint"}. An update only reaches builds with the same fingerprint, so this one would reach no phone. ${rebuild}`;
}

/** Store builds are made on a Mac, so EAS doesn't list them; their tags do. */
export function storeFingerprintProblem(
  app: string,
  local: string,
  builds: readonly IosBuild[],
): string | undefined {
  if (builds.some(({ fingerprint }) => fingerprint === local)) return undefined;
  const made = builds.map(({ tag, fingerprint }) => `${tag} (${fingerprint})`).join(", ");
  return `This code's native fingerprint is ${local}, and no ${app} build people can still use has it: ${made || "none is recorded"}. An update would reach no phone, so send a new build.`;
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

export function nativeFingerprint(
  mobile: URL,
  env: Record<string, string | undefined>,
  run: Run = runCommand,
): string {
  const resolve = ["exec", "expo-updates", "runtimeversion:resolve", "--platform", "ios"];
  return (JSON.parse(output(run, "pnpm", resolve, mobile, env)) as { runtimeVersion: string })
    .runtimeVersion;
}

export function publishUpdate(
  options: OtaOptions,
  {
    mobile,
    eas,
    shell,
    run = runCommand,
    storeBuilds = supportedBuilds,
    record = recordIosTag,
  }: {
    mobile: URL;
    eas: EasJson;
    shell: Readonly<Record<string, string | undefined>>;
    run?: Run;
    storeBuilds?: typeof supportedBuilds;
    record?: typeof recordIosTag;
  },
): number {
  const { env, problems } = updateEnv(options, eas, shell);
  if (problems.length) throw new Error(problems.join("\n"));
  if (!options.skipFingerprintCheck) {
    const local = nativeFingerprint(mobile, env, run);
    const product = products.find((name) => name === options.app);
    if (product && options.channel === "production") {
      const builds = storeBuilds(product);
      const problem = storeFingerprintProblem(product, local, builds);
      if (problem) throw new Error(problem);
      // Before it's published, so the old app check never misses an update people have.
      for (const build of builds.filter(({ fingerprint }) => fingerprint === local))
        record(iosTag(product, { ...build, update: build.update + 1 }), local);
    } else {
      // Previews are uploaded from GitHub's Mac, and Expo doesn't record an uploaded build's channel.
      const builds = JSON.parse(
        output(
          run,
          "eas",
          [
            "build:list",
            "--distribution",
            "internal",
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

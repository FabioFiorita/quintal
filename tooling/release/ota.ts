import { spawnSync } from "node:child_process";
import { phoneTag, recordPhoneTag, supportedBuilds, type PhoneBuild } from "./app-tags.ts";
import {
  previewEnvProblems,
  productionEnvProblems,
  readEasJson,
  type EasJson,
} from "./eas-profile.ts";
import { requireMainByHand } from "./plan.ts";
import { phonePlatform, products, type PhonePlatform, type Product } from "./products.ts";

export interface OtaOptions {
  readonly app: Product;
  readonly platform: PhonePlatform;
  readonly channel: string;
  readonly skipFingerprintCheck: boolean;
  readonly easArgs: readonly string[];
}

const usage = `Usage: node tooling/release/ota.ts --app <${products.join("|")}> --channel <preview|production> [--platform android] [--skip-fingerprint-check] [eas update options, such as --message]`;

const ownedByScript = ["--branch", "--environment", "-p"];

export function parseOtaArgs(argv: readonly string[]): OtaOptions {
  let app: string | undefined;
  let platform: string | undefined;
  let channel: string | undefined;
  let skipFingerprintCheck = false;
  const easArgs: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index] ?? "";
    const [flag = "", inline] = argument.split(/=(.*)/s);
    const value = () => inline ?? argv[++index];
    if (flag === "--app") app = value();
    else if (flag === "--platform") platform = value();
    else if (flag === "--channel") channel = value();
    else if (argument === "--skip-fingerprint-check") skipFingerprintCheck = true;
    else if (ownedByScript.includes(flag))
      throw new Error(
        `${flag} is set by this script from --app, --platform and --channel, so the update reaches the builds it was checked against. ${usage}`,
      );
    else easArgs.push(argument);
  }
  if (!products.includes(app as Product))
    throw new Error(`Name the app with --app ${products.join(" or ")}. ${usage}`);
  if (!channel) throw new Error(`Name the channel with --channel. ${usage}`);
  if (skipFingerprintCheck && channel === "production")
    throw new Error(
      "A production update is recorded on the build it reaches, so the check stays on.",
    );
  return {
    app: app as Product,
    platform: phonePlatform(app as Product, platform),
    channel,
    skipFingerprintCheck,
    easArgs,
  };
}

export function updateEnv(
  options: Pick<OtaOptions, "app" | "channel">,
  eas: EasJson,
  shell: Readonly<Record<string, string | undefined>>,
): { env: Record<string, string | undefined>; problems: string[] } {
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
  options: Pick<OtaOptions, "app" | "platform" | "channel">,
  local: string,
  builds: readonly ListedBuild[],
): string | undefined {
  const rebuild = `Build first with \`gh workflow run preview-phone.yml --ref main -f product=${options.app}\`, or pass --skip-fingerprint-check if you mean to publish for a build that hasn't been made yet.`;
  const [latest] = builds;
  if (!latest)
    return `Expo has no finished ${options.platform} ${options.channel} build. ${rebuild}`;
  const built = latest.runtime?.version ?? latest.fingerprint?.hash;
  if (built === local) return undefined;
  return `This code's native fingerprint is ${local}, but the latest ${options.platform} ${options.channel} build was made from ${built ?? "an unknown fingerprint"}. An update only reaches builds with the same fingerprint, so this one would reach no phone. ${rebuild}`;
}

export function storeFingerprintProblem(
  app: string,
  local: string,
  builds: readonly PhoneBuild[],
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
  platform: PhonePlatform,
  mobile: URL,
  env: Record<string, string | undefined>,
  run: Run = runCommand,
): string {
  const resolve = ["exec", "expo-updates", "runtimeversion:resolve", "--platform", platform];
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
    record = recordPhoneTag,
  }: {
    mobile: URL;
    eas: EasJson;
    shell: Readonly<Record<string, string | undefined>>;
    run?: Run;
    storeBuilds?: typeof supportedBuilds;
    record?: typeof recordPhoneTag;
  },
): number {
  const { env, problems } = updateEnv(options, eas, shell);
  if (problems.length) throw new Error(problems.join("\n"));
  if (!options.skipFingerprintCheck) {
    const local = nativeFingerprint(options.platform, mobile, env, run);
    if (options.channel === "production") {
      const builds = storeBuilds(options.app, options.platform);
      const problem = storeFingerprintProblem(options.app, local, builds);
      if (problem) throw new Error(problem);
      for (const build of builds.filter(({ fingerprint }) => fingerprint === local))
        record(
          phoneTag(options.platform, options.app, { ...build, update: build.update + 1 }),
          local,
        );
    } else {
      const builds = JSON.parse(
        output(
          run,
          "eas",
          [
            "build:list",
            "--distribution",
            "internal",
            "--platform",
            options.platform,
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
        options.platform,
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
    const root = new URL("../../", import.meta.url);
    if (options.channel === "preview") requireMainByHand(root, process.env);
    const mobile = new URL(`apps/${options.app}/mobile/`, root);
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

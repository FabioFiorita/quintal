import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { buildDesktop, desktopDirectory, refuseInMemoryClient } from "./build.ts";
import { appContentsProblem } from "./contents.ts";

const exec = promisify(execFile);

export const developerIdTeam = "9QH8M89WF9";

const appStoreConnectKey = ["ASC_KEY_ID", "ASC_ISSUER_ID", "ASC_PRIVATE_KEY_B64"] as const;
const notarizeCommand =
  "secret appstore -- pnpm --filter @tastik/desktop package:production --notarize";

type Env = Readonly<Record<string, string | undefined>>;

export function notarizeProblem(env: Env, platform: NodeJS.Platform) {
  if (platform !== "darwin") {
    return "--notarize runs only on macOS: signing needs the Developer ID Application certificate in the keychain. Package without --notarize here, or run it on a Mac.";
  }
  const missing = appStoreConnectKey.filter((name) => !env[name]);
  if (missing.length > 0) {
    return `--notarize needs the App Store Connect API key, and ${missing.join(", ")} is not set. Run \`${notarizeCommand}\`.`;
  }
  return undefined;
}

export function decodePrivateKey(base64: string) {
  const key = Buffer.from(base64, "base64").toString("utf8");
  if (!key.includes("-----BEGIN PRIVATE KEY-----")) {
    throw new Error(
      "ASC_PRIVATE_KEY_B64 is not a base64-encoded App Store Connect .p8 key. Store the .p8 file's contents encoded with `base64`.",
    );
  }
  return key;
}

const notaryCredentialsPreferredOverApiKey = [
  "APPLE_ID",
  "APPLE_APP_SPECIFIC_PASSWORD",
  "APPLE_KEYCHAIN_PROFILE",
];

export function notarizedBuild(env: Env, keyPath: string) {
  const childEnv: Record<string, string | undefined> = {
    ...env,
    APPLE_API_KEY: keyPath,
    APPLE_API_KEY_ID: env.ASC_KEY_ID,
    APPLE_API_ISSUER: env.ASC_ISSUER_ID,
  };
  for (const name of notaryCredentialsPreferredOverApiKey) delete childEnv[name];
  return {
    args: [`--config.mac.identity=${developerIdTeam}`, "--config.forceCodeSigning=true"],
    env: childEnv,
  };
}

const zipWithoutMacDiskImageTools = ["zip:arm64"];

/** The repository's releases, newest first, where a release build looks for a newer Tastik. */
export const githubReleases =
  "https://api.github.com/repos/FabioFiorita/quintal/releases?per_page=100";

/**
 * The release list a build checks for updates. Production builds check GitHub's; other builds
 * check none and say updates are unavailable, unless `--releases` names a list to check, as
 * the desktop verification does with one it serves.
 */
export function releaseList(server: "development" | "production", releases: string | undefined) {
  return releases ?? (server === "production" ? githubReleases : null);
}

/**
 * Refuses a Mac update file that doesn't offer a ZIP for each architecture. electron-updater
 * on an Apple silicon Mac takes the file whose name has `arm64`, and on an Intel Mac the one
 * without, so the release needs exactly one of each.
 */
export function macUpdateProblem(latestMac: string) {
  const files = [...latestMac.matchAll(/^\s*-\s+url:\s*(\S+)\s*$/gm)].map(([, url]) => url ?? "");
  const zips = files.filter((url) => url.endsWith(".zip"));
  const arm = zips.filter((url) => url.includes("arm64"));
  if (arm.length === 1 && zips.length === 2) return undefined;
  return `latest-mac.yml must list one Apple silicon ZIP and one Intel ZIP, and lists ${zips.join(", ") || "none"}. Package the Mac app with both architectures.`;
}

interface PackageFlags {
  readonly mac?: boolean;
  readonly linux?: boolean;
  readonly notarize?: boolean;
}

const packagedApps: Readonly<Record<string, string>> = {
  "--linux": "linux-unpacked/resources/app.asar",
  "--mac": "mac-arm64/Tastik.app/Contents/Resources/app.asar",
};

export async function refuseBundledPackages(packages: string, targets: readonly string[]) {
  for (const target of targets) {
    const asar = packagedApps[target];
    if (!asar) continue;
    const problem = await appContentsProblem(join(packages, asar));
    if (problem) throw new Error(problem);
  }
}

export function platformTargets({ mac, linux, notarize }: PackageFlags, platform: NodeJS.Platform) {
  const forMac = mac || notarize;
  return [
    ...(linux || !forMac ? ["--linux"] : []),
    ...(forMac ? ["--mac", ...(platform === "darwin" ? [] : zipWithoutMacDiskImageTools)] : []),
  ];
}

async function packageDesktop() {
  const { values } = parseArgs({
    options: {
      mac: { type: "boolean" },
      linux: { type: "boolean" },
      notarize: { type: "boolean" },
      server: { type: "string", default: "development" },
      releases: { type: "string" },
    },
  });
  const targets = platformTargets(values, process.platform);

  const server = values.server;
  if (server !== "development" && server !== "production") {
    throw new Error(`--server takes development or production, not ${server}.`);
  }
  if (values.notarize) {
    const problem = notarizeProblem(process.env, process.platform);
    if (problem) throw new Error(problem);
  }
  const privateKey = values.notarize
    ? decodePrivateKey(process.env.ASC_PRIVATE_KEY_B64 ?? "")
    : null;

  const electron = JSON.parse(
    await readFile(join(desktopDirectory, "node_modules/electron/package.json"), "utf8"),
  ) as { version: string };

  await buildDesktop(join(desktopDirectory, "dist/app"), server, {
    releases: releaseList(server, values.releases),
  });
  await refuseInMemoryClient(join(desktopDirectory, "dist/app"));

  const keyDirectory = privateKey ? await mkdtemp(join(tmpdir(), "tastik-notarize-")) : null;
  try {
    let signing = { args: [] as string[], env: process.env as Env };
    if (privateKey && keyDirectory) {
      const keyPath = join(keyDirectory, `AuthKey_${process.env.ASC_KEY_ID}.p8`);
      await writeFile(keyPath, privateKey, { mode: 0o600 });
      signing = notarizedBuild(process.env, keyPath);
    }
    const { stdout, stderr } = await exec(
      join(desktopDirectory, "node_modules/.bin/electron-builder"),
      [
        ...targets,
        "--publish",
        "never",
        "--config",
        "electron-builder.json",
        `--config.electronVersion=${electron.version}`,
        ...signing.args,
      ],
      {
        cwd: desktopDirectory,
        env: { ...signing.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
      },
    );
    console.log(stdout, stderr);
  } finally {
    if (keyDirectory) await rm(keyDirectory, { recursive: true, force: true });
  }
  await refuseBundledPackages(join(desktopDirectory, "dist/packages"), targets);
  if (targets.includes("--mac")) {
    const latestMac = await readFile(
      join(desktopDirectory, "dist/packages/latest-mac.yml"),
      "utf8",
    );
    const problem = macUpdateProblem(latestMac);
    if (problem) throw new Error(problem);
  }
  console.log("Packaged Tastik desktop in dist/packages.");
}

if (import.meta.main) await packageDesktop();

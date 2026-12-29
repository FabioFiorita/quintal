import { execFile } from "node:child_process";
import { access, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { buildDesktop, desktopDirectory, refuseInMemoryClient, type ReleaseFeed } from "./build.ts";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { type Env, withNotarization } from "../../../../tooling/release/mac-signing.ts";
import { appContentsProblem } from "./contents.ts";

const exec = promisify(execFile);

const zipWithoutMacDiskImageTools = ["zip:arm64"];

export const githubReleases =
  "https://api.github.com/repos/FabioFiorita/quintal/releases?per_page=100";

export function releaseFeed(
  server: "development" | "production",
  releases: string | undefined,
): ReleaseFeed | null {
  if (releases !== undefined) return { list: releases, platforms: ["darwin", "linux"] };
  return server === "production" ? { list: githubReleases, platforms: ["darwin"] } : null;
}

interface ReleaseFlags {
  readonly server: string;
  readonly notarize?: boolean;
  readonly releases?: string;
}

export function releasesProblem({ server, notarize, releases }: ReleaseFlags) {
  if (releases === undefined || (server !== "production" && !notarize)) return undefined;
  return "--releases points the app at a test release list, so a production or notarized build packaged with it would never see Tastik's GitHub releases and would never update. Package production and notarized builds without --releases.";
}

export function macChannel(version: string) {
  if (version === appVersion.version) return "latest-mac.yml";
  const suffix = version.slice(appVersion.version.length);
  if (version.startsWith(appVersion.version) && /^-beta\.[1-9]\d*$/.test(suffix))
    return "beta-mac.yml";
  throw new Error("Use the app version, optionally followed by -beta.N.");
}

export async function macUpdateProblem(packages: string, version = appVersion.version) {
  const macUpdateFile = macChannel(version);
  const file = join(packages, macUpdateFile);
  const text = await readFile(file, "utf8").catch(() => undefined);
  if (text === undefined) {
    return `${file} is missing. The Mac app finds each update through it, so a release without it tells everyone they have the latest version. Keep the Mac zip target and the publish entry in electron-builder.json.`;
  }
  if (!text.split(/\r?\n/).includes(`version: ${version}`))
    return `${macUpdateFile} must describe ${version}.`;
  const urls = [...text.matchAll(/^\s*-\s+url:\s*(\S+)\s*$/gm)].map(([, url]) => url ?? "");
  const zips = urls.filter((url) => url.endsWith(".zip"));
  const [zip] = zips;
  if (zips.length !== 1 || zip === undefined || !/arm64.*\.zip$/.test(zip)) {
    return `${macUpdateFile} must name exactly one Apple silicon ZIP, and names ${urls.join(", ") || "none"}. The Mac app installs the ZIP it lists, so keep the Mac zip target arm64 only in electron-builder.json.`;
  }
  for (const url of urls) {
    const found = await access(join(packages, url)).then(
      () => true,
      () => false,
    );
    if (!found) {
      return `${macUpdateFile} names ${url}, which isn't in ${packages}, so the release would offer a download that doesn't exist. Package the Mac app again.`;
    }
  }
  return undefined;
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
      version: { type: "string", default: appVersion.version },
    },
  });
  const macUpdateFile = macChannel(values.version);
  const targets = platformTargets(values, process.platform);

  const server = values.server;
  if (server !== "development" && server !== "production") {
    throw new Error(`--server takes development or production, not ${server}.`);
  }
  const releasesRefused = releasesProblem(values);
  if (releasesRefused) throw new Error(releasesRefused);

  const electron = JSON.parse(
    await readFile(join(desktopDirectory, "node_modules/electron/package.json"), "utf8"),
  ) as { version: string };

  await buildDesktop(join(desktopDirectory, "dist/app"), server, {
    version: values.version,
    releases: releaseFeed(server, values.releases),
  });
  await rm(join(desktopDirectory, "dist/packages", macUpdateFile), { force: true });
  await refuseInMemoryClient(join(desktopDirectory, "dist/app"));

  const run = async (signing: { args: string[]; env: Env }) => {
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
  };
  await (values.notarize ? withNotarization("tastik", run) : run({ args: [], env: process.env }));
  await refuseBundledPackages(join(desktopDirectory, "dist/packages"), targets);
  if (targets.includes("--mac")) {
    const problem = await macUpdateProblem(join(desktopDirectory, "dist/packages"), values.version);
    if (problem) throw new Error(problem);
  }
  console.log("Packaged Tastik desktop in dist/packages.");
}

if (import.meta.main) await packageDesktop();

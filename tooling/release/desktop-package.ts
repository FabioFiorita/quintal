import { execFile } from "node:child_process";
import { access, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { productReleases } from "@quintal/desktop/releases";
import type { DesktopSettings } from "@quintal/desktop/settings";
import { appContentsProblem } from "./desktop-contents.ts";
import {
  buildDesktop,
  imageOf,
  refuseSampleData,
  type DesktopProject,
  type NamedServer,
} from "./desktop-build.ts";
import { checkRelease } from "./mac-check.ts";
import { type Env, withNotarization } from "./mac-signing.ts";

const exec = promisify(execFile);

const zipWithoutMacDiskImageTools = ["zip:arm64"];

const repository = "FabioFiorita/quintal";

export const githubReleases = `https://api.github.com/repos/${repository}/releases?per_page=100`;

export function releaseFeed(
  server: NamedServer,
  releases: string | undefined,
): DesktopSettings["releases"] {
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
  return "--releases points the app at a test release list, so a production or notarized build packaged with it would never see the product's GitHub releases and would never update. Package production and notarized builds without --releases.";
}

export function builderConfig(project: DesktopProject) {
  const { name, scheme, appId, category, product } = project;
  const image = imageOf(project);
  const { tag } = productReleases(product);
  const entitlements = "build/entitlements.mac.plist";
  const icon = "build/icon.png";
  const arch = ["arm64"];
  return {
    appId,
    productName: name,
    copyright: "Copyright © Fábio Fiorita",
    directories: { app: "dist/app", output: "dist/packages", buildResources: "build" },
    files: ["**/*"],
    asar: true,
    protocols: [{ name, schemes: [scheme] }],
    publish: {
      provider: "generic",
      url: `https://github.com/${repository}/releases/download/${tag("${version}")}`,
    },
    linux: {
      target: ["AppImage", "tar.gz"],
      artifactName: `${image}-\${version}.\${ext}`,
      category: category.linux,
      executableName: scheme,
      icon,
    },
    dmg: { artifactName: `${image}-\${version}-\${arch}.\${ext}` },
    mac: {
      target: [
        { target: "dmg", arch },
        { target: "zip", arch },
      ],
      artifactName: `${image}-\${version}-\${arch}-mac.\${ext}`,
      category: category.mac,
      identity: "-",
      hardenedRuntime: true,
      gatekeeperAssess: false,
      entitlements,
      entitlementsInherit: entitlements,
      icon,
    },
  };
}

function macChannel(project: DesktopProject, version: string) {
  if (version === project.version) return "latest-mac.yml";
  const suffix = version.slice(project.version.length);
  if (version.startsWith(project.version) && /^-beta\.[1-9]\d*$/.test(suffix))
    return "beta-mac.yml";
  throw new Error("Use the app version, optionally followed by -beta.N.");
}

export async function macUpdateProblem(
  project: DesktopProject,
  packages: string,
  version = project.version,
) {
  const macUpdateFile = macChannel(project, version);
  const file = join(packages, macUpdateFile);
  const text = await readFile(file, "utf8").catch(() => undefined);
  if (text === undefined) {
    return `${file} is missing. The Mac app finds each update through it, so a release without it tells everyone they have the latest version. Keep the Mac zip target and the publish entry in builderConfig.`;
  }
  if (!text.split(/\r?\n/).includes(`version: ${version}`))
    return `${macUpdateFile} must describe ${version}.`;
  const urls = [...text.matchAll(/^\s*-\s+url:\s*(\S+)\s*$/gm)].map(([, url]) => url ?? "");
  const zips = urls.filter((url) => url.endsWith(".zip"));
  const [zip] = zips;
  if (zips.length !== 1 || zip === undefined || !/arm64.*\.zip$/.test(zip)) {
    return `${macUpdateFile} must name exactly one Apple silicon ZIP, and names ${urls.join(", ") || "none"}. The Mac app installs the ZIP it lists, so keep the Mac zip target arm64 only in builderConfig.`;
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

async function refuseBundledPackages(
  { name }: DesktopProject,
  packages: string,
  targets: readonly string[],
) {
  const packaged = [
    ...(targets.includes("--linux") ? ["linux-unpacked/resources/app.asar"] : []),
    ...(targets.includes("--mac") ? [`mac-arm64/${name}.app/Contents/Resources/app.asar`] : []),
  ];
  for (const asar of packaged) {
    const problem = await appContentsProblem(join(packages, asar));
    if (problem) throw new Error(problem);
  }
}

function platformTargets({ mac, linux, notarize }: PackageFlags, platform: NodeJS.Platform) {
  const forMac = mac || notarize;
  return [
    ...(linux || !forMac ? ["--linux"] : []),
    ...(forMac ? ["--mac", ...(platform === "darwin" ? [] : zipWithoutMacDiskImageTools)] : []),
  ];
}

export async function packageDesktop(project: DesktopProject) {
  const { directory, product, name } = project;
  const { values } = parseArgs({
    options: {
      mac: { type: "boolean" },
      linux: { type: "boolean" },
      notarize: { type: "boolean" },
      server: { type: "string", default: "development" },
      releases: { type: "string" },
      version: { type: "string", default: project.version },
    },
  });
  const { server, version } = values;
  if (server !== "development" && server !== "production") {
    throw new Error(`--server takes development or production, not ${server}.`);
  }
  const releasesRefused = releasesProblem(values);
  if (releasesRefused) throw new Error(releasesRefused);
  const macUpdateFile = macChannel(project, version);
  const targets = platformTargets(values, process.platform);
  const app = join(directory, "dist/app");
  const packages = join(directory, "dist/packages");

  const electron = JSON.parse(
    await readFile(join(directory, "node_modules/electron/package.json"), "utf8"),
  ) as { version: string };

  await buildDesktop(project, app, server, {
    version,
    releases: releaseFeed(server, values.releases),
  });
  await rm(join(packages, macUpdateFile), { force: true });
  await refuseSampleData(app);
  const config = join(directory, "dist/electron-builder.json");
  await writeFile(config, JSON.stringify(builderConfig(project)));

  const run = async (signing: { args: string[]; env: Env }) => {
    const { stdout, stderr } = await exec(
      join(directory, "node_modules/.bin/electron-builder"),
      [
        ...targets,
        "--publish",
        "never",
        "--config",
        config,
        `--config.electronVersion=${electron.version}`,
        ...signing.args,
      ],
      { cwd: directory, env: { ...signing.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } },
    );
    console.log(stdout, stderr);
  };
  await (values.notarize ? withNotarization(product, run) : run({ args: [], env: process.env }));
  await refuseBundledPackages(project, packages, targets);
  if (targets.includes("--mac")) {
    const problem = await macUpdateProblem(project, packages, version);
    if (problem) throw new Error(problem);
  }
  console.log(`Packaged ${name} in ${packages}.`);
}

export const checkMacRelease = (project: DesktopProject) =>
  checkRelease(
    { name: project.name, image: imageOf(project), scheme: project.scheme },
    process.argv[2],
  );

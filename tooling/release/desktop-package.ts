import { execFile } from "node:child_process";
import { access, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { macUpdateFile, productReleases } from "@quintal/desktop/releases";
import type { DesktopSettings } from "@quintal/desktop/settings";
import semver from "semver";
import { appContentsProblem } from "./desktop-contents.ts";
import {
  appFor,
  buildDesktop,
  imageOf,
  refuseSampleData,
  type DesktopProject,
  type NamedServer,
} from "./desktop-build.ts";
import { checkRelease } from "./mac-check.ts";
import { type Env, withNotarization, withWebLinks } from "./mac-signing.ts";

const exec = promisify(execFile);

const zipWithoutMacDiskImageTools = ["zip:arm64"];

const repository = "FabioFiorita/quintal";

export const githubReleases = `https://api.github.com/repos/${repository}/releases?per_page=100`;

/** The Dev app's one release, which every night's build replaces. */
const newestDev = (product: string) =>
  `https://github.com/${repository}/releases/download/${product}-dev/`;

interface UpdateFlags {
  readonly server: NamedServer;
  readonly notarize?: boolean;
  readonly releases?: string;
}

export function updatesFor(
  product: string,
  { server, notarize, releases }: UpdateFlags,
): DesktopSettings["updates"] {
  if (releases !== undefined) return { from: { releases }, platforms: ["darwin", "linux"] };
  const platforms = ["darwin"];
  if (server === "production") return { from: { releases: githubReleases }, platforms };
  return notarize ? { from: { newest: newestDev(product) }, platforms } : null;
}

export function releasesProblem({ server, notarize, releases }: UpdateFlags) {
  if (releases === undefined || (server !== "production" && !notarize)) return undefined;
  return "--releases points the app at a test release list, so a production or notarized build packaged with it would never see the product's GitHub releases and would never update. Package production and notarized builds without --releases.";
}

const ownEntitlements = "build/entitlements.mac.plist";
const webLinkEntitlements = "dist/entitlements.mac.plist";

export const provisioningProfile = (server: NamedServer) => `build/${server}.provisionprofile`;

export function builderConfig(
  project: DesktopProject,
  server: NamedServer,
  { notarize = false }: Pick<UpdateFlags, "notarize"> = {},
) {
  const { category, product } = project;
  const app = appFor(project, server);
  const { name, scheme, appId, webLinksAppId } = app;
  const opensWebLinks = notarize && webLinksAppId !== undefined;
  const image = imageOf(app);
  const { tag } = productReleases(product);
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
      url:
        server === "production"
          ? `https://github.com/${repository}/releases/download/${tag("${version}")}`
          : newestDev(product),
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
      entitlements: opensWebLinks ? webLinkEntitlements : ownEntitlements,
      entitlementsInherit: ownEntitlements,
      ...(opensWebLinks && { provisioningProfile: provisioningProfile(server) }),
      icon,
    },
  };
}

/** The Dev app counts its own versions, so only it can have another one than the product's. */
export function versionProblem(project: DesktopProject, server: NamedServer, version: string) {
  if (!semver.valid(version) || semver.prerelease(version))
    return `${version} isn't a version, such as ${project.version}.`;
  return server === "production" && version !== project.version
    ? `The production app has the product's own version, ${project.version}, not ${version}.`
    : undefined;
}

export async function macUpdateProblem(packages: string, version: string) {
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

async function refuseBundledPackages(name: string, packages: string, targets: readonly string[]) {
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
  const { directory, product } = project;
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
  const packaged = appFor(project, server);
  const { name } = packaged;
  const flags = { ...values, server } as const;
  const refused = releasesProblem(flags) ?? versionProblem(project, server, version);
  if (refused) throw new Error(refused);
  const targets = platformTargets(values, process.platform);
  const app = join(directory, "dist/app");
  const packages = join(directory, "dist/packages");

  const electron = JSON.parse(
    await readFile(join(directory, "node_modules/electron/package.json"), "utf8"),
  ) as { version: string };

  await buildDesktop(project, app, server, {
    version,
    updates: updatesFor(product, flags),
  });
  await rm(join(packages, macUpdateFile), { force: true });
  await refuseSampleData(app);
  const config = join(directory, "dist/electron-builder.json");
  await writeFile(config, JSON.stringify(builderConfig(project, server, flags)));
  const entitlements = await readFile(join(directory, ownEntitlements), "utf8");
  await writeFile(join(directory, webLinkEntitlements), withWebLinks(entitlements, packaged));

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
  await refuseBundledPackages(name, packages, targets);
  if (targets.includes("--mac")) {
    const problem = await macUpdateProblem(packages, version);
    if (problem) throw new Error(problem);
  }
  console.log(`Packaged ${name} in ${packages}.`);
}

/** Checks a packaged Mac app, whose file name says which of the product's two apps it is. */
export function checkMacRelease({ apps }: DesktopProject) {
  const file = process.argv[2];
  const found = [apps.development, apps.production].find((app) =>
    basename(file ?? "").startsWith(`${imageOf(app)}-`),
  );
  const app = found ?? apps.production;
  return checkRelease({ name: app.name, image: imageOf(app), scheme: app.scheme }, file);
}

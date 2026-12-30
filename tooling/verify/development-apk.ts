import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, globSync } from "node:fs";
import { constants, copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { nativeFingerprint } from "./android.ts";

const repository = "FabioFiorita/quintal";
const tag = "android-development";
const apps = join(import.meta.dirname, "../../apps");

/** Every product with a phone app. It reads the folders, so a new product's app is built without joining a list. */
export function phoneApps(folder = apps) {
  return globSync("*/mobile/app.config.ts", { cwd: folder })
    .map((path) => path.split(sep)[0]!)
    .sort();
}

export function hasBuild(name: string, assets: string[]) {
  return assets.includes(name + ".apk") && assets.includes(name + ".apk.sha256");
}

function releaseAssets() {
  return execFileSync(
    "gh",
    [
      "release",
      "view",
      tag,
      "--repo",
      repository,
      "--json",
      "assets",
      "--jq",
      '.assets[] | select(.state == "uploaded") | .name',
    ],
    { encoding: "utf8" },
  ).split("\n");
}

function fetchAsset(name: string, destination: string) {
  execFileSync("curl", [
    "--disable",
    "--proto",
    "=https",
    "--fail",
    "--silent",
    "--show-error",
    "--location",
    "--output",
    destination,
    `https://github.com/${repository}/releases/download/${tag}/${name}`,
  ]);
}

export async function verifyApk(
  apk: string,
  filename: string,
  checksum: string,
  destination: string,
) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(apk)) hash.update(chunk);
  const digest = hash.digest("hex");
  if (checksum.trimEnd() !== `${digest}  ${filename}`)
    throw new Error("Android development APK checksum mismatch.");
  await copyFile(apk, destination, constants.COPYFILE_EXCL);
  return digest;
}

async function download(name: string, destination: string) {
  const dir = await mkdtemp(join(tmpdir(), "android-build-"));
  try {
    const filename = name + ".apk";
    const apk = join(dir, filename);
    fetchAsset(filename + ".sha256", apk + ".sha256");
    fetchAsset(filename, apk);
    return await verifyApk(apk, filename, await readFile(apk + ".sha256", "utf8"), destination);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [command, app, destination] = process.argv.slice(2);
  const known = phoneApps();
  if (command === "list") {
    console.log(`apps=${JSON.stringify(known)}`);
    process.exit();
  }
  if (!app || !known.includes(app) || (command !== "plan" && command !== "download")) {
    throw new Error(
      `Usage: node tooling/verify/development-apk.ts list | plan|download ${known.join("|")} [output.apk]`,
    );
  }
  const mobile = join(apps, app, "mobile");
  const fingerprint = nativeFingerprint(mobile);
  if (!/^[a-f0-9]{40}$/.test(fingerprint)) throw new Error("Invalid Expo native fingerprint.");
  const build = `${app}-x86_64-${fingerprint}`;
  if (command === "plan") {
    console.log(`name=${build}\nbuild=${!hasBuild(build, releaseAssets())}`);
  } else {
    if (!destination) throw new Error("Choose a new file for the development APK.");
    console.log(await download(build, destination));
  }
}

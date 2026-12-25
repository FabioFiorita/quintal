import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { constants, copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { products } from "../release/products.ts";
import { nativeFingerprint } from "./android.ts";

const repository = "FabioFiorita/quintal";
const tag = "android-development";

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
  const [command, name, destination] = process.argv.slice(2);
  const app = products.find((product) => product === name);
  if (!app || (command !== "plan" && command !== "download")) {
    throw new Error(
      `Usage: node tooling/verify/development-apk.ts plan|download ${products.join("|")} [output.apk]`,
    );
  }
  const mobile = join(import.meta.dirname, "../../apps", app, "mobile");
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

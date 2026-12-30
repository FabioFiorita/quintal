import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, globSync } from "node:fs";
import {
  constants,
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  utimes,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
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
  const options = [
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
  ];
  execFileSync("curl", options, { stdio: "pipe" });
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

/** Names an app's APK after its native inputs, so an APK fits every commit that didn't change them. */
function buildName(mobile: string) {
  const fingerprint = nativeFingerprint(mobile);
  if (!/^[a-f0-9]{40}$/.test(fingerprint)) throw new Error("Invalid Expo native fingerprint.");
  return `${basename(dirname(mobile))}-x86_64-${fingerprint}`;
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

/** The APK of a branch whose native inputs aren't on main yet, which only its own workflow run holds for a day. */
async function downloadFromRun(name: string, destination: string) {
  const dir = await mkdtemp(join(tmpdir(), "android-build-"));
  try {
    const from = ["--repo", repository, "--name", name, "--dir", dir];
    execFileSync("gh", ["run", "download", ...from], { stdio: "pipe" });
    await copyFile(join(dir, `${name}.apk`), destination, constants.COPYFILE_EXCL);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const keptFor = 14 * 24 * 60 * 60_000;

/** CI's APK for the app as it is in this checkout, kept once for every worktree on this machine. */
export async function readyApk(mobileDirectory: string) {
  const folder = join(homedir(), ".cache/quintal/android");
  const name = buildName(resolve(mobileDirectory));
  const apk = join(folder, `${name}.apk`);
  const now = new Date();
  const kept = await utimes(apk, now, now).then(
    () => true,
    () => false,
  );
  if (kept) return apk;
  await mkdir(folder, { recursive: true });
  for (const file of await readdir(folder)) {
    const path = join(folder, file);
    const used = await stat(path).catch(() => undefined);
    if (used && now.getTime() - used.mtimeMs > keptFor) await rm(path, { force: true });
  }
  const pending = `${apk}.${process.pid}`;
  try {
    await download(name, pending).catch(() => downloadFromRun(name, pending));
    await rename(pending, apk);
  } catch (cause) {
    await rm(pending, { force: true });
    throw new Error(
      `CI has no APK for this checkout's native inputs (${name}). Merge the latest main if they come from there. If this branch changes them, push it, run "gh workflow run android.yml --ref <branch>" and start again when it finishes, or pass --build to build here, which takes minutes and 6 GB of memory.`,
      { cause },
    );
  }
  return apk;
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
  const build = buildName(mobile);
  if (command === "plan") {
    console.log(`name=${build}\nbuild=${!hasBuild(build, releaseAssets())}`);
  } else {
    if (!destination) throw new Error("Choose a new file for the development APK.");
    console.log(await download(build, destination));
  }
}

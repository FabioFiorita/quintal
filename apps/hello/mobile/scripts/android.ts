import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const mobileDirectory = resolve(import.meta.dirname, "..");
const root = resolve(mobileDirectory, "../../..");
const androidDirectory = join(mobileDirectory, "android");
const apk = join(androidDirectory, "app/build/outputs/apk/debug/app-debug.apk");
const fingerprint = join(mobileDirectory, ".verify/android-fingerprint");

export async function requireAndroidLoad(operation: string, limit = 10) {
  if (process.platform !== "linux")
    throw new Error("Hello mobile verification is Android on Linux.");
  const [oneMinute] = (await readFile("/proc/loadavg", "utf8")).split(" ");
  const load = Number(oneMinute);
  if (!Number.isFinite(load) || load > limit) {
    throw new Error(
      `Stopped before ${operation}. One-minute load was ${oneMinute}; the limit is ${limit}.`,
    );
  }
  console.log(`One-minute load before ${operation} was ${oneMinute}.`);
}

export function androidTool(name: "adb" | "emulator") {
  const sdk =
    process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(homedir(), "Android/Sdk");
  return join(sdk, name === "adb" ? "platform-tools" : "emulator", name);
}

export async function androidDependencies() {
  for (const name of ["adb", "emulator"] as const) {
    await access(androidTool(name)).catch(() => {
      throw new Error(`Missing Android SDK ${name}. Install it in the user's SDK cache first.`);
    });
  }
  for (const command of ["java", "agent-device", "nice"]) {
    const result = spawnSync(command, [command === "java" ? "-version" : "--version"]);
    if (result.error || result.status !== 0)
      throw new Error(`Missing ${command}. Add it to PATH first.`);
  }
}

function run(file: string, args: string[], cwd: string) {
  const result = spawnSync(file, args, {
    cwd,
    stdio: "inherit",
    env: {
      ...process.env,
      CI: "1",
      EXPO_NO_TELEMETRY: "1",
      CMAKE_BUILD_PARALLEL_LEVEL: "2",
    },
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${file} failed with ${result.signal ?? result.status}.`);
}

export async function buildAndroid() {
  const abi = process.arch === "arm64" ? "arm64-v8a" : "x86_64";
  const hash = createHash("sha256").update(abi);
  for (const file of [join(root, "pnpm-lock.yaml"), join(mobileDirectory, "app.json")]) {
    hash.update(await readFile(file));
  }
  const digest = hash.digest("hex");
  if ((await readFile(fingerprint, "utf8").catch(() => "")) === digest) {
    const found = await access(apk).then(
      () => true,
      () => false,
    );
    if (found) return apk;
  }

  await requireAndroidLoad("Android prebuild");
  await rm(fingerprint, { force: true });
  run(
    "nice",
    ["-n", "19", "pnpm", "exec", "expo", "prebuild", "--platform", "android", "--no-install"],
    mobileDirectory,
  );
  await requireAndroidLoad("the Gradle build");
  run(
    "nice",
    [
      "-n",
      "19",
      "./gradlew",
      "--no-daemon",
      "--max-workers=4",
      ":app:assembleDebug",
      `-PreactNativeArchitectures=${abi}`,
    ],
    androidDirectory,
  );
  await access(apk);
  await mkdir(join(mobileDirectory, ".verify"), { recursive: true });
  await writeFile(fingerprint, digest);
  return apk;
}

if (import.meta.main) {
  await androidDependencies();
  console.log(await buildAndroid());
}

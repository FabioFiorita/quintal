import { spawnSync } from "node:child_process";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { heavyStep } from "./machine.ts";

export function metroEnvironment(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const watching = Object.entries(environment).filter(([name]) => name !== "CI");
  return { ...Object.fromEntries(watching), EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1" };
}

export const androidLimits = {
  /** Expo prebuild, Gradle with its workers and the native compilers need about this much free. */
  buildMemoryMiB: 6144,
  buildLoad: 10,
  niceness: 19,
  gradleWorkers: 4,
};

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

function nativeFingerprint(mobileDirectory: string) {
  const result = spawnSync(
    join(mobileDirectory, "node_modules/.bin/expo-updates"),
    ["fingerprint:generate", "--platform", "android"],
    { cwd: mobileDirectory, encoding: "utf8" },
  );
  if (result.status !== 0)
    throw new Error(`Expo couldn't fingerprint the native app: ${result.stderr}`);
  return (JSON.parse(result.stdout) as { hash: string }).hash;
}

export async function buildAndroid(mobileDirectory: string) {
  const androidDirectory = join(mobileDirectory, "android");
  const apk = join(androidDirectory, "app/build/outputs/apk/debug/app-debug.apk");
  const fingerprint = join(mobileDirectory, ".verify/android-fingerprint");
  const abi = process.arch === "arm64" ? "arm64-v8a" : "x86_64";
  const digest = `${abi}:${nativeFingerprint(mobileDirectory)}`;
  if ((await readFile(fingerprint, "utf8").catch(() => "")) === digest) {
    const found = await access(apk).then(
      () => true,
      () => false,
    );
    if (found) return apk;
  }

  await heavyStep(
    "the Android build",
    { memoryMiB: androidLimits.buildMemoryMiB, maxLoad: androidLimits.buildLoad },
    async () => {
      await rm(fingerprint, { force: true });
      run(
        "nice",
        [
          "-n",
          String(androidLimits.niceness),
          "pnpm",
          "exec",
          "expo",
          "prebuild",
          "--platform",
          "android",
          "--no-install",
        ],
        mobileDirectory,
      );
      run(
        "nice",
        [
          "-n",
          String(androidLimits.niceness),
          "./gradlew",
          "--no-daemon",
          `--max-workers=${androidLimits.gradleWorkers}`,
          ":app:assembleDebug",
          `-PreactNativeArchitectures=${abi}`,
        ],
        androidDirectory,
      );
    },
  );
  await access(apk);
  await mkdir(join(mobileDirectory, ".verify"), { recursive: true });
  await writeFile(fingerprint, digest);
  return apk;
}

if (import.meta.main) {
  await androidDependencies();
  console.log(await buildAndroid(resolve(process.argv[2] ?? ".")));
}

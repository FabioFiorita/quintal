import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { machineLock, moveLock, releaseLock, tryLock } from "../checks/machine-lock.ts";
import { androidDependencies, androidTool, buildAndroid, metroEnvironment } from "./android.ts";
import { featuresCommand, VerifyCli, type VerifyRun } from "./verify-cli.ts";

export interface PhoneApp {
  /** The product name people see, like "Tastik". */
  readonly name: string;
  /** The app's folder, like apps/tastik/mobile. */
  readonly mobileDirectory: string;
  /** The development build's Android package. */
  readonly packageName: string;
  /** The development build's link scheme. */
  readonly scheme: string;
  /** The environment variable that picks one emulator when several are booted. */
  readonly serialVariable: string;
  /** The app's features.ts; see `featuresCommand`. */
  readonly features: URL;
  /** Log line prefixes the local integrations write, by the name `integrations` prints. */
  readonly logs: Readonly<Record<string, string>>;
  /** Ports of test servers on this machine that the app talks to, reached from the emulator. */
  readonly serverPorts?: readonly number[];
  /** Variables for Metro, such as the address of a test server that the app would otherwise find on the internet. */
  readonly environment?: Readonly<Record<string, string>>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const exec = promisify(execFile);

async function adb(serial: string, ...args: string[]) {
  return (
    await exec(androidTool("adb"), ["-s", serial, ...args], { timeout: 60_000 })
  ).stdout.trim();
}

async function serialOf(directory: string) {
  return readFile(join(directory, "emulator.serial"), "utf8");
}

async function driver(directory: string, args: string[]) {
  const json = await readFile(join(directory, "driver.json"), "utf8").catch(() => "");
  if (!json)
    throw new Error(
      "Bind an agent-device command for this action or use the launch details from status with your own device tools.",
    );
  const [file, ...prefix] = JSON.parse(json) as [string, ...string[]];
  return (
    await exec(file, [...prefix, ...args], { cwd: root, timeout: 90_000, maxBuffer: 2_000_000 })
  ).stdout.trim();
}

/**
 * The bound agent-device's arguments that open the app on Metro, or one of its screens by link.
 * Both name the app: a link alone needs a cloud connection the Device panel's command lacks.
 */
export function openArguments(
  app: Pick<PhoneApp, "packageName" | "scheme">,
  metroPort: number,
  path?: string,
) {
  if (path) return ["open", app.packageName, `${app.scheme}://${path.replace(/^\//, "")}`];
  const metro = `http://localhost:${metroPort}`;
  const launch = `${app.scheme}://expo-development-client/?url=${encodeURIComponent(metro)}&disableOnboarding=1`;
  // A cold start: the development client crashes when a running app receives its launch link.
  return ["open", app.packageName, launch, "--relaunch"];
}

// Other Android launchers use this per-user path and the same pid, owner and command.
const emulatorLocks = join(homedir(), ".cache", "android-emulator-locks");
export function emulatorLock(serial: string, directory = emulatorLocks) {
  return machineLock(`android-${serial}`, directory);
}

/**
 * Claims the emulator for one run on this machine, so two worktrees never drive the same emulator.
 * The claim lasts while its process lives: `start`, then the Metro server it leaves running.
 */
export function claimEmulator(
  serial: string,
  run: { directory: string; command: string; serialVariable: string },
  lockDirectory = emulatorLocks,
) {
  const attempt = tryLock(emulatorLock(serial, lockDirectory), {
    pid: process.pid,
    owner: run.directory,
    command: run.command,
  });
  if (!attempt.acquired) {
    const { pid, command } = attempt.holder;
    throw new Error(
      `${serial} is in use by ${command} (pid ${pid}). Wait for it or select a free emulator and set ${run.serialVariable}.`,
    );
  }
}

export function releaseEmulator(
  serial: string,
  runDirectory: string,
  lockDirectory = emulatorLocks,
) {
  releaseLock(emulatorLock(serial, lockDirectory), runDirectory);
}

export class VerifyPhone extends VerifyCli {
  readonly #app: PhoneApp;

  constructor(app: PhoneApp) {
    super(join(root, ".verify", `${app.name.toLowerCase()}-mobile`));
    this.#app = app;
  }

  async #bootedEmulator() {
    const wanted = process.env[this.#app.serialVariable];
    const { stdout } = await exec(androidTool("adb"), ["devices"], { timeout: 20_000 });
    const devices = Array.from(stdout.matchAll(/^(emulator-\d+)\s+device$/gm), ([, id]) => id!);
    if (wanted) {
      if (!devices.includes(wanted)) throw new Error(`Android device ${wanted} isn't booted.`);
      return wanted;
    }
    if (devices.length !== 1) {
      throw new Error(
        `Found ${devices.length} booted emulators. Start one with your Android tools, or set ${this.#app.serialVariable}.`,
      );
    }
    return devices[0]!;
  }

  async #appLogs(serial: string, prefix: string) {
    const pid = await adb(serial, "shell", "pidof", this.#app.packageName).catch(() => "");
    if (!/^\d+$/.test(pid)) throw new Error(`Open ${this.#app.name} to start recording.`);
    const logs = await adb(
      serial,
      "logcat",
      "-d",
      "--pid",
      pid,
      "-v",
      "raw",
      "-s",
      "ReactNativeJS:I",
    );
    return logs
      .split("\n")
      .filter((line) => line.startsWith(prefix))
      .map((line) => JSON.parse(line.slice(prefix.length)) as unknown);
  }

  protected async checkDependencies() {
    await androidDependencies();
  }

  protected async launch(run: VerifyRun) {
    const { mobileDirectory } = this.#app;
    const serial = await this.#bootedEmulator();
    claimEmulator(serial, {
      directory: run.directory,
      command: `${this.#app.name} phone verification in ${run.directory}`,
      serialVariable: this.#app.serialVariable,
    });
    await writeFile(join(run.directory, "emulator.serial"), serial);
    const apk = await buildAndroid(mobileDirectory);
    await adb(serial, "install", "-r", apk);
    for (const port of [run.port, ...(this.#app.serverPorts ?? [])]) {
      await adb(serial, "reverse", `tcp:${port}`, `tcp:${port}`);
    }
    return {
      file: join(mobileDirectory, "node_modules/.bin/expo"),
      args: [
        "start",
        "--dev-client",
        "--localhost",
        "--port",
        String(run.port),
        "--max-workers",
        "2",
      ],
      cwd: mobileDirectory,
      env: metroEnvironment({ ...process.env, ...this.#app.environment }),
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/status`, { signal: AbortSignal.timeout(500) });
      return response.ok && (await response.text()).includes("packager-status:running");
    } catch {
      return false;
    }
  }

  protected override async targetSpawned(directory: string, pid: number) {
    moveLock(emulatorLock(await serialOf(directory)), directory, pid);
  }

  protected override async cleanup(directory: string) {
    const serial = await serialOf(directory).catch(() => undefined);
    if (serial) releaseEmulator(serial, directory);
  }

  protected override async runDetails(directory: string, port: number) {
    const [, packageName, launchUrl] = openArguments(this.#app, port);
    return { emulator: await serialOf(directory), packageName, launchUrl };
  }

  protected override targetCommands() {
    const { name, packageName, features, logs } = this.#app;
    const command = (
      usage: string,
      execute: (args: string[], run: VerifyRun) => Promise<unknown>,
    ) => ({
      usage,
      run: async (args: string[], id: string) => {
        const run = await this.readRun(id);
        if (!run) throw new Error(`Run start --run ${id} first.`);
        return execute(args, run);
      },
    });
    return {
      features: featuresCommand(features),
      bind: command("bind <argv.json>", async ([path], run) => {
        const args = JSON.parse(await readFile(resolve(path!), "utf8")) as unknown;
        if (!Array.isArray(args) || !args.length || !args.every((arg) => typeof arg === "string")) {
          throw new Error("Provide the bound agent-device executable and argument array as JSON.");
        }
        await writeFile(join(run.directory, "driver.json"), JSON.stringify(args), { mode: 0o600 });
        return "Bound the agent-device invocation.";
      }),
      open: command("open [path]", async ([path], run) =>
        driver(run.directory, openArguments(this.#app, run.port, path)),
      ),
      language: command("language <en|pt-BR>", async ([locale], run) => {
        if (locale !== "en" && locale !== "pt-BR")
          throw new Error("Use language en or language pt-BR.");
        const serial = await serialOf(run.directory);
        await adb(
          serial,
          "shell",
          "cmd",
          "locale",
          "set-app-locales",
          packageName,
          "--locales",
          locale,
        );
        return `${name} now runs in ${locale}. Reopen the development client.`;
      }),
      scheme: command("scheme <light|dark>", async ([mode], run) => {
        if (mode !== "light" && mode !== "dark")
          throw new Error("Use scheme light or scheme dark.");
        return driver(run.directory, ["settings", "appearance", mode]);
      }),
      integrations: command("integrations", async (_args, run) => {
        const serial = await serialOf(run.directory);
        const entries = await Promise.all(
          Object.entries(logs).map(
            async ([kind, prefix]) => [kind, await this.#appLogs(serial, prefix)] as const,
          ),
        );
        return Object.fromEntries(entries);
      }),
      snapshot: command("snapshot", (_args, run) => driver(run.directory, ["snapshot", "-i"])),
      tap: command("tap <label>", ([label], run) =>
        driver(run.directory, ["press", `label=${JSON.stringify(label)}`, "--settle"]),
      ),
      type: command("type <label> <text>", ([label, value], run) =>
        driver(run.directory, [
          "fill",
          `label=${JSON.stringify(label)} editable=true`,
          "--settle",
          "--",
          value!,
        ]),
      ),
      wait: command("wait <text>", ([value], run) =>
        driver(run.directory, ["wait", "text", value!]),
      ),
      screenshot: command("screenshot <path>", async ([path], run) => {
        const output = resolve(path!);
        await mkdir(dirname(output), { recursive: true });
        return driver(run.directory, ["screenshot", output]);
      }),
      close: command("close", (_args, run) => driver(run.directory, ["close"])),
    };
  }
}

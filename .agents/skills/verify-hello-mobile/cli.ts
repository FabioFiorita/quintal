import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  androidDependencies,
  androidLimits,
  androidTool,
  buildAndroid,
  mobileDirectory,
  waitForEmulatorLoad,
} from "../../../apps/hello/mobile/scripts/android.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { VerifyHelloServer } from "../verify-hello-server/server.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const runs = join(root, ".verify/hello-mobile");
const emulatorOwners = join(runs, "emulator-owners");
const legacyClaim = join(runs, "emulator-owner");
const packageName = "com.quintal.hello";
const exec = promisify(execFile);

function worker(directory: string) {
  return new VerifyHelloServer(join(directory, "worker"));
}

async function adb(...args: string[]) {
  return (await exec(androidTool("adb"), args, { timeout: 20_000 })).stdout.trim();
}

export function availableEmulatorPort(devices: string[]) {
  for (let port = 5554; port <= 5584; port += 2) {
    if (!devices.includes(`emulator-${port}`)) return port;
  }
  throw new Error("No free Android emulator slot is available.");
}

function emulatorClaim(avd: string) {
  return join(emulatorOwners, `${avd}.owner`);
}

async function emulatorSerial(directory: string) {
  return readFile(join(directory, "emulator.serial"), "utf8").catch(
    async (error: NodeJS.ErrnoException) => {
      if (
        error.code === "ENOENT" &&
        (await readFile(legacyClaim, "utf8").catch(() => "")) === directory
      ) {
        return "emulator-5554";
      }
      throw error;
    },
  );
}

async function startEmulator(directory: string, avd: string) {
  await waitForEmulatorLoad();
  await mkdir(emulatorOwners, { recursive: true });
  await writeFile(join(directory, "emulator.avd"), avd);
  await writeFile(emulatorClaim(avd), directory, { flag: "wx" }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "EEXIST")
        throw new Error(`Another verification run owns Android profile ${avd}.`);
      throw error;
    },
  );
  const devices = Array.from(
    (await adb("devices")).matchAll(/^emulator-\d+(?=\s)/gm),
    ([id]) => id,
  );
  for (const device of devices) {
    const name = (await adb("-s", device, "emu", "avd", "name")).split("\n")[0];
    if (name === avd) throw new Error(`Android profile ${avd} is already running.`);
  }
  const port = availableEmulatorPort(devices);
  const serial = `emulator-${port}`;
  await writeFile(join(directory, "emulator.serial"), serial);
  const log = await open(join(directory, "emulator.log"), "a");
  const process = spawn(
    "nice",
    [
      "-n",
      String(androidLimits.niceness),
      androidTool("emulator"),
      "-avd",
      avd,
      "-cores",
      String(androidLimits.emulatorCores),
      "-memory",
      String(androidLimits.emulatorMemoryMiB),
      "-port",
      String(port),
      "-read-only",
      "-no-window",
      "-no-audio",
      "-no-snapshot",
      "-gpu",
      "swiftshader",
    ],
    { detached: true, stdio: ["ignore", log.fd, log.fd] },
  );
  try {
    await once(process, "spawn");
    await writeFile(join(directory, "emulator.pid"), String(process.pid));
    process.unref();
    for (let attempt = 0; attempt < 90; attempt++) {
      if (process.exitCode !== null || process.signalCode !== null) {
        throw new Error(await readFile(join(directory, "emulator.log"), "utf8"));
      }
      const booted = await adb("-s", serial, "shell", "getprop", "sys.boot_completed").catch(
        () => "",
      );
      if (booted === "1") {
        const name = await adb("-s", serial, "shell", "getprop", "ro.boot.qemu.avd_name");
        if (name !== avd) throw new Error(`Android device ${serial} is running profile ${name}.`);
        return serial;
      }
      await setTimeout(1_000);
    }
    throw new Error("The owned Android emulator did not finish booting.");
  } finally {
    await log.close();
  }
}

async function stopEmulator(pid: number) {
  function signal(value: "SIGTERM" | "SIGKILL" | 0) {
    try {
      process.kill(-pid, value);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") return false;
      throw error;
    }
  }
  if (!signal("SIGTERM")) return;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (!signal(0)) return;
    await setTimeout(100);
  }
  signal("SIGKILL");
}

async function driver(directory: string, args: string[]) {
  const json = await readFile(join(directory, "driver.json"), "utf8").catch(() => "");
  if (!json)
    throw new Error(
      "Open the owned emulator in the Device panel and bind its agent-device command.",
    );
  const [file, ...prefix] = JSON.parse(json) as [string, ...string[]];
  return (
    await exec(file, [...prefix, ...args], { cwd: root, timeout: 90_000, maxBuffer: 2_000_000 })
  ).stdout.trim();
}

class VerifyHelloMobile extends VerifyCli {
  private readonly client: "real" | "local";

  constructor(client: "real" | "local") {
    super(runs);
    this.client = client;
  }

  protected override get startUsage() {
    return "start [--client real|local]";
  }

  protected async checkDependencies() {
    await androidDependencies();
  }

  protected async launch(run: VerifyRun) {
    const avd = process.env.HELLO_MOBILE_AVD;
    if (!avd) throw new Error("Set HELLO_MOBILE_AVD to an available Android emulator profile.");
    const available = (await exec(androidTool("emulator"), ["-list-avds"])).stdout.split(/\r?\n/);
    if (!available.includes(avd))
      throw new Error("HELLO_MOBILE_AVD does not match an installed emulator profile.");
    const apk = await buildAndroid();
    const serial = await startEmulator(run.directory, avd);
    await adb("-s", serial, "install", "-r", apk);
    const api = this.client === "real" ? await worker(run.directory).start("default") : undefined;
    await writeFile(join(run.directory, "client"), this.client);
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
      env: {
        ...process.env,
        CI: "1",
        EXPO_NO_TELEMETRY: "1",
        EXPO_OFFLINE: "1",
        EXPO_PUBLIC_HELLO_CLIENT: this.client,
        EXPO_PUBLIC_HELLO_API_ORIGIN: api?.url.replace("127.0.0.1", "10.0.2.2"),
      },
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

  protected override async runDetails(directory: string) {
    return {
      emulator: await emulatorSerial(directory),
      client: await readFile(join(directory, "client"), "utf8"),
    };
  }

  protected override async cleanup(directory: string) {
    try {
      await worker(directory).stop("default");
    } finally {
      const avd = await readFile(join(directory, "emulator.avd"), "utf8").catch(() => "");
      const claim = avd ? emulatorClaim(avd) : legacyClaim;
      if ((await readFile(claim, "utf8").catch(() => "")) === directory) {
        const pid = Number(await readFile(join(directory, "emulator.pid"), "utf8").catch(() => ""));
        if (pid > 0) await stopEmulator(pid);
        await rm(claim, { force: true });
      }
    }
  }

  protected override targetCommands() {
    const command = (
      usage: string,
      execute: (args: string[], run: VerifyRun) => Promise<string>,
    ) => ({
      usage,
      run: async (args: string[], id: string) => {
        const run = await this.readRun(id);
        if (!run) throw new Error(`Run start --run ${id} first.`);
        return execute(args, run);
      },
    });
    return {
      bind: command("bind <argv.json>", async ([path], run) => {
        const args = JSON.parse(await readFile(resolve(path), "utf8")) as unknown;
        if (!Array.isArray(args) || !args.length || !args.every((arg) => typeof arg === "string")) {
          throw new Error("Provide the bound agent-device executable and argument array as JSON.");
        }
        await writeFile(join(run.directory, "driver.json"), JSON.stringify(args), { mode: 0o600 });
        return "Bound the agent-device invocation.";
      }),
      open: command("open [scenario]", async ([scenario], run) => {
        if (scenario)
          return driver(run.directory, [
            "open",
            `hello:///?verify=${encodeURIComponent(scenario)}`,
          ]);
        const metro = `http://10.0.2.2:${run.port}`;
        const launch = `hello://expo-development-client/?url=${encodeURIComponent(metro)}&disableOnboarding=1`;
        return driver(run.directory, ["open", packageName, "--foreground", "--launch-url", launch]);
      }),
      snapshot: command("snapshot", (_args, run) => driver(run.directory, ["snapshot", "-i"])),
      analytics: command("analytics", async (_args, run) => {
        const serial = await emulatorSerial(run.directory);
        const pid = await adb("-s", serial, "shell", "pidof", packageName).catch(() => "");
        if (!/^\d+$/.test(pid))
          throw new Error("Open Hello with v open to start recording events.");
        const logs = await adb(
          "-s",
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
        const prefix = "HELLO_ANALYTICS ";
        const entries = logs.split("\n").filter((line) => line.startsWith(prefix));
        return JSON.stringify(
          entries.map((line) => JSON.parse(line.slice(prefix.length))),
          null,
          2,
        );
      }),
      tap: command("tap <name>", ([name], run) =>
        driver(run.directory, ["press", `label=${JSON.stringify(name)}`, "--settle"]),
      ),
      type: command("type <name> <text>", ([name, value], run) =>
        driver(run.directory, [
          "fill",
          `label=${JSON.stringify(name)} editable=true`,
          value,
          "--settle",
        ]),
      ),
      wait: command("wait <text>", ([value], run) =>
        driver(run.directory, ["wait", "text", value]),
      ),
      screenshot: command("screenshot <path>", async ([path], run) => {
        const output = resolve(path);
        await mkdir(dirname(output), { recursive: true });
        return driver(run.directory, ["screenshot", output]);
      }),
      close: command("close", (_args, run) => driver(run.directory, ["close"])),
    };
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const index = args.indexOf("--client");
  const client = index === -1 ? "real" : args[index + 1];
  if ((client !== "real" && client !== "local") || (index !== -1 && args[0] !== "start")) {
    console.error("Use start --client real or start --client local.");
    process.exitCode = 1;
  } else {
    if (index !== -1) args.splice(index, 2);
    process.exitCode = await new VerifyHelloMobile(client).run(args);
  }
}

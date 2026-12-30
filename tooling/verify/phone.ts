import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { setTimeout } from "node:timers/promises";
import { machineLock, moveLock, releaseLock, tryLock } from "../checks/machine-lock.ts";
import { sandboxPath } from "@quintal/sandbox/address";
import { androidTool, buildAndroid, buildDependencies, metroEnvironment } from "./android.ts";
import { readyApk } from "./development-apk.ts";
import { findPhone, isReady, screenIn, type Phone } from "./phone-screen.ts";
import { featuresCommand, reservePort, VerifyCli, type VerifyRun } from "./verify-cli.ts";

export interface PhoneApp {
  /** The product name people see, like "Tastik". */
  readonly name: string;
  /** The app's folder, like apps/tastik/mobile. */
  readonly mobileDirectory: string;
  /** The development build's Android package. */
  readonly packageName: string;
  /** The development build's link scheme. */
  readonly scheme: string;
  /** The app's features.ts; see `featuresCommand`. */
  readonly features: URL;
  /** Log line prefixes the local integrations write, by the name `integrations` prints. */
  readonly logs: Readonly<Record<string, string>>;
  /** True when Metro also runs the product's real server with sample data, which `ask` commands. */
  readonly sampleServer?: true;
  /** The test server the app talks to, which starts and stops with the run. */
  readonly server?: {
    /** A script that takes --port and, after "--", the command it runs once the server answers. */
    readonly script: URL;
    /** The port the app calls, which leads to this run's own. */
    readonly appPort: number;
    /** Options of `start` that go to the script. */
    readonly options: readonly string[];
    /** Ports the script opens itself, the same on the phone. */
    readonly ports: readonly number[];
  };
  /** Variables for Metro, such as the address of a test server that the app would otherwise find on the internet. */
  readonly environment?: Readonly<Record<string, string>>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const exec = promisify(execFile);

async function adb({ adbPort, serial }: Phone, ...args: string[]) {
  const to = ["-P", String(adbPort), "-s", serial, ...args];
  return (await exec(androidTool("adb"), to, { timeout: 60_000 })).stdout.trim();
}

const phoneFile = (directory: string) => join(directory, "phone.json");

async function phoneOf(directory: string) {
  return JSON.parse(await readFile(phoneFile(directory), "utf8")) as Phone;
}

async function drive({ command: [file, ...prefix] }: Phone, ...args: string[]) {
  const options = { cwd: root, timeout: 90_000, maxBuffer: 5_000_000 };
  return (await exec(file, [...prefix, ...args], options)).stdout.trim();
}

/**
 * agent-device's arguments that open the app on Metro, or one of its screens by link. Both name the
 * app: a link alone needs a cloud connection the Device panel's command lacks. The launch link also
 * turns off what Expo puts over the app: the tips, the menu at launch and the floating tools button.
 */
export function openArguments(
  app: Pick<PhoneApp, "packageName" | "scheme">,
  metroPort: number,
  path?: string,
) {
  if (path) return ["open", app.packageName, `${app.scheme}://${path.replace(/^\//, "")}`];
  const metro = `http://localhost:${metroPort}`;
  const launch = `${app.scheme}://expo-development-client/?url=${encodeURIComponent(metro)}&disableOnboarding=1&disableAutoLaunch=1&disableFab=1`;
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
  run: { directory: string; command: string },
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
      `${serial} is in use by ${command} (pid ${pid}). Wait for it or open a free device.`,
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

const firstOpenWithin = 90_000;
const linkOpensWithin = 45_000;
/** A link sent while the app restarts, as after an edit, never arrives, so it's sent again. */
const linkLostAfter = 15_000;

export class VerifyPhone extends VerifyCli {
  readonly #app: PhoneApp;
  readonly #options: PhoneOptions;

  constructor(app: PhoneApp, options: PhoneOptions) {
    super(join(root, ".verify", `${app.name.toLowerCase()}-mobile`));
    this.#app = app;
    this.#options = options;
  }

  static async cli(app: PhoneApp, argv: string[]) {
    const { args, ...options } = phoneOptions(argv, app.server?.options);
    if (args[0] !== "start") return new VerifyPhone(app, options).run(argv);
    return new VerifyPhone(app, options).run(args);
  }

  protected override get startUsage() {
    const own = (this.#app.server?.options ?? []).map((option) => ` [${option}]`).join("");
    return `start --device <agent-device command> [--build]${own}`;
  }

  /** Metro waits for the product's test server, and an account's takes the longest. */
  protected override get healthyWithin() {
    return 60_000;
  }

  protected async checkDependencies() {
    if (this.#options.build) await buildDependencies();
  }

  protected async launch(run: VerifyRun) {
    const { mobileDirectory, name, server } = this.#app;
    const { build, device, server: asked } = this.#options;
    if (!device) throw new Error(`Pass the phone to use: ${this.startUsage}.`);
    const [phone, apk] = await Promise.all([
      findPhone(device),
      build ? buildAndroid(mobileDirectory) : readyApk(mobileDirectory),
    ]);
    claimEmulator(phone.serial, {
      directory: run.directory,
      command: `${name} phone verification in ${run.directory}`,
    });
    await writeFile(phoneFile(run.directory), JSON.stringify(phone), { mode: 0o600 });
    await adb(phone, "install", "-r", apk);
    await adb(phone, "shell", "pm", "clear", this.#app.packageName);
    const reach = (onPhone: number, here = onPhone) =>
      adb(phone, "reverse", `tcp:${onPhone}`, `tcp:${here}`);
    await reach(run.port);
    const metro = ["start", "--dev-client", "--localhost", "--port", String(run.port)];
    const expo = [join(mobileDirectory, "node_modules/.bin/expo"), ...metro, "--max-workers", "2"];
    const env = metroEnvironment({ ...process.env, ...this.#app.environment });
    const [file, ...args] = expo as [string, ...string[]];
    if (!server) return { file, args, cwd: mobileDirectory, env };
    const { port, release } = await reservePort();
    await release();
    await reach(server.appPort, port);
    for (const own of server.ports) await reach(own);
    const script = [fileURLToPath(server.script), "--port", String(port), ...asked];
    return {
      file: process.execPath,
      args: [...script, "--", ...expo],
      cwd: mobileDirectory,
      env,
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
    moveLock(emulatorLock((await phoneOf(directory)).serial), directory, pid);
  }

  protected override async cleanup(directory: string) {
    const phone = await phoneOf(directory).catch(() => undefined);
    if (phone) releaseEmulator(phone.serial, directory);
  }

  protected override async runDetails(directory: string) {
    const { serial, adbPort } = await phoneOf(directory);
    return { emulator: serial, adbPort, packageName: this.#app.packageName };
  }

  /** What JavaScript logged on the phone, narrowed by logcat's own options. */
  async #lines(phone: Phone, ...only: string[]) {
    const logs = await adb(phone, "logcat", "-d", "-v", "raw", ...only, "-s", "ReactNativeJS:I");
    return logs.split("\n");
  }

  /** The line the app logs once it's at the starting point a link asks for. Other links have none. */
  async #startingPointSignal(path: string) {
    const name = /^\/?start\/([^?]+)/.exec(path)?.[1];
    if (name === undefined) return undefined;
    const { startingPoints } = (await featuresCommand(this.#app.features).run([], "")) as {
      startingPoints: Readonly<Record<string, string>>;
    };
    if (!Object.hasOwn(startingPoints, name))
      throw new Error(`${this.#app.name} has no starting point "${name}". features lists them.`);
    return `STARTING_POINT ${name}`;
  }

  /** Opens the app or a link into it, and answers only when the new screen shows its content. */
  async #open(run: VerifyRun, path?: string) {
    const phone = await phoneOf(run.directory);
    const signal = path === undefined ? 'Running "main"' : await this.#startingPointSignal(path);
    const since = await adb(phone, "shell", "date", "+%s.%3N");
    const deadline = Date.now() + (path === undefined ? firstOpenWithin : linkOpensWithin);
    const send = () => drive(phone, ...openArguments(this.#app, run.port, path), "--no-snapshot");
    await send();
    let sentAt = Date.now();
    let arrived = signal === undefined;
    let before: string | undefined;
    while (Date.now() < deadline) {
      await setTimeout(300);
      arrived ||= (await this.#lines(phone, "-T", since)).some((line) => line.startsWith(signal!));
      if (!arrived) {
        if (path !== undefined && Date.now() - sentAt > linkLostAfter) {
          await send();
          sentAt = Date.now();
        }
        continue;
      }
      const screen = screenIn(await drive(phone, "snapshot", "--json"), this.#app.packageName);
      const now = JSON.stringify(screen);
      if (isReady(screen) && now === before) return drive(phone, "snapshot", "-i");
      before = now;
    }
    const seen = await drive(phone, "snapshot", "-i").catch(String);
    throw new Error(
      `${this.#app.name} didn't open ${path ?? "on this run's Metro"} in time. logs has Metro's errors. On the screen now:\n${seen}`,
    );
  }

  protected override targetCommands() {
    const { name, packageName, features, logs, sampleServer } = this.#app;
    const command = (
      usage: string,
      execute: (args: string[], phone: Phone, run: VerifyRun) => Promise<unknown>,
    ) => ({
      usage,
      run: async (args: string[], id: string) => {
        const run = await this.readRun(id);
        if (!run) throw new Error(`Run start --run ${id} first.`);
        return execute(args, await phoneOf(run.directory), run);
      },
    });
    return {
      start: {
        usage: this.startUsage,
        run: async (_args: string[], id: string) => {
          const started = await this.start(id);
          return `${JSON.stringify(started, null, 2)}\n${await this.#open((await this.readRun(id))!)}`;
        },
      },
      features: featuresCommand(features),
      open: command("open [path]", ([path], _phone, run) => this.#open(run, path)),
      language: command("language <en|pt-BR>", async ([locale], phone, run) => {
        if (locale !== "en" && locale !== "pt-BR")
          throw new Error("Use language en or language pt-BR.");
        const set = ["shell", "cmd", "locale", "set-app-locales", packageName];
        await adb(phone, ...set, "--locales", locale);
        return this.#open(run);
      }),
      scheme: command("scheme <light|dark>", async ([mode], phone) => {
        if (mode !== "light" && mode !== "dark")
          throw new Error("Use scheme light or scheme dark.");
        return drive(phone, "settings", "appearance", mode);
      }),
      integrations: command("integrations", async (_args, phone) => {
        const pid = await adb(phone, "shell", "pidof", packageName).catch(() => "");
        if (!pid) throw new Error(`Open ${name} to start recording.`);
        const lines = await this.#lines(phone, "--pid", pid);
        return Object.fromEntries(
          Object.entries(logs).map(([kind, prefix]) => [
            kind,
            lines
              .filter((line) => line.startsWith(prefix))
              .map((line) => JSON.parse(line.slice(prefix.length)) as unknown),
          ]),
        );
      }),
      ...(sampleServer && {
        ask: command("ask <command> [value…]", ([asked, ...values], _phone, run) =>
          askServer(run.url, asked!, values.map(valueOf)),
        ),
      }),
      snapshot: command("snapshot", (_args, phone) => drive(phone, "snapshot", "-i")),
      tap: command("tap <label>", ([label], phone) =>
        drive(phone, "press", `label=${JSON.stringify(label)}`, "--settle"),
      ),
      type: command("type <label> <text>", ([label, value], phone) =>
        drive(
          phone,
          "fill",
          `label=${JSON.stringify(label)} editable=true`,
          "--settle",
          "--",
          value!,
        ),
      ),
      wait: command("wait <text>", ([value], phone) => drive(phone, "wait", "text", value!)),
      screenshot: command("screenshot <path>", async ([path], phone) => {
        const output = resolve(path!);
        await mkdir(dirname(output), { recursive: true });
        return drive(phone, "screenshot", output);
      }),
    };
  }
}

/** What someone typed as a value: JSON where it is, and text where it isn't, such as an email. */
function valueOf(typed: string): unknown {
  try {
    return JSON.parse(typed);
  } catch {
    return typed;
  }
}

async function askServer(url: string, command: string, args: unknown[]) {
  const response = await fetch(`${url}${sandboxPath}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command, args }),
  });
  const { result, error } = (await response.json()) as { result?: unknown; error?: string };
  if (error !== undefined) throw new Error(error);
  return result ?? "done";
}

interface PhoneOptions {
  readonly device?: string | undefined;
  readonly build: boolean;
  readonly server: readonly string[];
}

/** Takes `start`'s own options out of the arguments every verify command shares. */
export function phoneOptions(argv: readonly string[], ofServer: readonly string[] = []) {
  const args: string[] = [];
  const server: string[] = [];
  let device: string | undefined;
  let build = process.arch === "arm64";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--device") device = argv[(index += 1)];
    else if (arg === "--build") build = true;
    else if (ofServer.includes(arg)) server.push(arg);
    else args.push(arg);
  }
  return { args, device, build, server };
}

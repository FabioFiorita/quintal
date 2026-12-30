import { access, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { askCommand } from "./ask.ts";
import { BrowserDriver, type ReadRun } from "./browser.ts";
import {
  featuresCommand,
  reservePort,
  VerifyCli,
  type VerifyCommand,
  type VerifyRun,
} from "./verify-cli.ts";
import { electronIn, windowFlags } from "./desktop-launcher.ts";
import { chooseFromMenu, readMenu } from "./mac-menu.ts";
import { heavyStep } from "./machine.ts";
import { offlinePostHog } from "./offline-posthog.ts";

export interface DesktopApp {
  /** The Electron app's folder, like apps/tastik/desktop. */
  readonly directory: string;
  /** The link scheme the window loads the app from, as in tastik://app/. */
  readonly scheme: string;
  /** The packaged AppImage that `start --packaged` runs. */
  readonly packaged: string;
  /** The command that builds the packaged AppImage. */
  readonly packageCommand: string;
  /** The features.ts of the web app inside the window; see `featuresCommand`. */
  readonly features: URL;
  ensureElectron(): Promise<void>;
  /** Builds a development bundle with the local integrations into the folder, talking to `server` when given. */
  build(directory: string, server?: `http://127.0.0.1:${number}`): Promise<void>;
  /** A script that takes --port, serves the product's test server there, and runs the command after `--`. */
  readonly server?: URL;
  /**
   * The module with the product's real server and its sample data. Development builds always talk to it,
   * and `ask` commands it.
   */
  readonly samples?: string;
  sandboxMode(app: string): Promise<{ mode: "sandboxed" | "unsandboxed" }>;
  /** Launches the app a second time with a link, the way the operating system hands one over. */
  handOverLink(app: string, options: { profile: string; link: string }): Promise<void>;
  /** Commands only this app needs, such as reading its local integrations. */
  commands(browser: BrowserDriver, readRun: ReadRun): Record<string, VerifyCommand>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const browser = new BrowserDriver({ connectOverCdp: true });

function profileOf(directory: string) {
  return join(dirname(directory), "profiles", basename(directory));
}

async function freePort() {
  const { port, release } = await reservePort();
  await release();
  return port;
}

type DesktopBuild = "development" | "packaged" | "server";

/** A development build of the web app plus Electron's main and preload bundles. */
const desktopBuildMemoryMiB = 3072;

export class VerifyDesktop extends VerifyCli {
  readonly #app: DesktopApp;
  readonly #build: DesktopBuild;

  constructor(name: string, app: DesktopApp, build: DesktopBuild) {
    super(join(root, ".verify", `${name}-desktop`));
    this.#app = app;
    this.#build = build;
  }

  static async cli(name: string, app: DesktopApp, args: string[]) {
    const isPackaged = args.includes("--packaged");
    const withServer = args.includes("--server");
    if ((isPackaged || withServer) && args[0] !== "start") {
      console.error("Use --packaged or --server only with start.");
      return 1;
    }
    if (withServer && (isPackaged || !app.server)) {
      console.error(app.server ? "Use --server without --packaged." : `${name} has no --server.`);
      return 1;
    }
    const build = isPackaged ? "packaged" : withServer ? "server" : "development";
    return new VerifyDesktop(name, app, build).run(
      args.filter((arg) => arg !== "--packaged" && arg !== "--server"),
    );
  }

  protected override get startUsage() {
    return this.#app.server ? "start [--packaged | --server]" : "start [--packaged]";
  }

  protected override get healthyWithin() {
    return process.platform === "darwin" ? 60_000 : super.healthyWithin;
  }

  protected async checkDependencies() {
    await this.#app.ensureElectron();
    await browser.check();
    if (this.#build === "packaged") {
      await access(this.#app.packaged).catch(() => {
        throw new Error(`Run ${this.#app.packageCommand} before start --packaged.`);
      });
    }
  }

  protected async launch(run: VerifyRun) {
    const debugging = [
      ...windowFlags,
      `--remote-debugging-port=${run.port}`,
      "--remote-debugging-address=127.0.0.1",
      `--user-data-dir=${profileOf(run.directory)}`,
      "--password-store=gnome-libsecret",
    ];
    if (this.#build === "packaged") {
      await writeFile(join(run.directory, "desktop.json"), JSON.stringify({ build: "packaged" }));
      return {
        file: this.#app.packaged,
        args: [...debugging, offlinePostHog],
        cwd: run.directory,
        env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: "1", TMPDIR: run.directory },
      };
    }
    const app = join(run.directory, "app");
    const { samples, server: script } = this.#app;
    const serverPort = this.#build === "server" || samples ? await freePort() : undefined;
    const server =
      serverPort === undefined ? undefined : (`http://127.0.0.1:${serverPort}` as const);
    await heavyStep("the desktop build", { memoryMiB: desktopBuildMemoryMiB }, () =>
      this.#app.build(app, server),
    );
    const { mode } = await this.#app.sandboxMode(app);
    await writeFile(
      join(run.directory, "desktop.json"),
      JSON.stringify({ build: "development", sandbox: mode, ...(server && { server }) }),
    );
    const electron = electronIn(this.#app.directory);
    const electronArgs = [...debugging, ...(mode === "unsandboxed" ? ["--no-sandbox"] : []), app];
    if (serverPort !== undefined) {
      const serves = samples
        ? [fileURLToPath(new URL("./run-samples.ts", import.meta.url)), "--module", samples]
        : [fileURLToPath(script!)];
      return {
        file: process.execPath,
        args: [...serves, "--port", String(serverPort), "--", electron, ...electronArgs],
        cwd: run.directory,
      };
    }
    return { file: electron, args: electronArgs, cwd: run.directory };
  }

  protected override async runDetails(directory: string) {
    return JSON.parse(await readFile(join(directory, "desktop.json"), "utf8")) as Record<
      string,
      unknown
    >;
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/json/list`, { signal: AbortSignal.timeout(500) });
      if (!response.ok) return false;
      const targets = (await response.json()) as { type: string; url: string }[];
      return targets.some(
        (target) => target.type === "page" && target.url.startsWith(`${this.#app.scheme}://app/`),
      );
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    const { scheme } = this.#app;
    const readRun = (id: string) => this.readRun(id);
    const command = browser.commandFor(readRun);
    return {
      features: featuresCommand(this.#app.features),
      "deep-link": {
        usage: "deep-link <url>",
        run: async ([link]: string[], id: string) => {
          const run = await readRun(id);
          if (!run || !link) throw new Error(`Start a run, then pass a ${scheme}:// link.`);
          const details = await this.runDetails(run.directory);
          if (details.build !== "development") {
            throw new Error("deep-link delivers links to development runs only.");
          }
          await this.#app.handOverLink(join(run.directory, "app"), {
            profile: profileOf(run.directory),
            link,
          });
          return `Delivered ${link} as a second launch.`;
        },
      },
      menu: {
        usage: "menu [item]",
        run: async ([item]: string[], id: string) => {
          if (!(await readRun(id))) throw new Error("Start a run first.");
          return item ? chooseFromMenu(item) : readMenu();
        },
      },
      ...browser.commands(readRun),
      ...browser.pageCommands(readRun),
      open: command("open <path>", 1, ([path]) => {
        if (!path?.startsWith("/")) throw new Error("Open an app path starting with /.");
        return ["eval", `(location.assign(${JSON.stringify(`${scheme}://app${path}`)}), "opened")`];
      }),
      "attempt-outside-navigation": command("attempt-outside-navigation", 0, () => [
        "eval",
        '(location.assign("https://outside.invalid/"), window.open("https://outside.invalid/"), location.href)',
      ]),
      opened: {
        usage: "opened",
        run: async (_args: string[], id: string) => {
          const run = await readRun(id);
          if (!run) throw new Error("Start a run first.");
          const recorded = await readFile(
            join(profileOf(run.directory), "opened-in-browser.txt"),
            "utf8",
          ).catch(() => "");
          return recorded.split("\n").filter(Boolean);
        },
      },
      posthog: command("posthog", 0, () => [
        "eval",
        `performance.getEntriesByType("resource").filter((entry) => entry.name.includes("posthog")).map((entry) => ({ url: entry.name.split("?")[0], status: entry.responseStatus }))`,
      ]),
      ...(this.#app.samples && {
        ask: askCommand(async (id) => {
          const run = await readRun(id);
          return run && ((await this.runDetails(run.directory))["server"] as string | undefined);
        }),
      }),
      ...this.#app.commands(browser, readRun),
    };
  }
}

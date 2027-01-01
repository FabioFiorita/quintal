import { createHash } from "node:crypto";
import { access, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  appFor,
  buildDesktop,
  packagedAppImage,
  type DesktopProject,
} from "../release/desktop-build.ts";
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
  /** The app's desktop/project.ts, which its builds and packages also use. */
  readonly project: DesktopProject;
  /** The features.ts of the web app inside the window; see `featuresCommand`. */
  readonly features: URL;
  ensureElectron(): Promise<void>;
  /** A script that takes --port, serves the product there, and runs the command after `--`. */
  readonly server?: URL;
  /**
   * The module with the product's real server and its sample data, which `ask` commands. A development
   * build always talks to one of the two.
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

/**
 * A short name for the run's folder. Chromium puts a socket in TMPDIR, and refuses a path over 107
 * characters, which a run in a deep worktree passes.
 */
function shortNameOf(directory: string) {
  return `/tmp/quintal-${createHash("sha256").update(directory).digest("hex").slice(0, 16)}`;
}

async function freePort() {
  const { port, release } = await reservePort();
  await release();
  return port;
}

type DesktopBuild = "development" | "packaged";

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
    if (isPackaged && args[0] !== "start") {
      console.error("Use --packaged only with start.");
      return 1;
    }
    return new VerifyDesktop(name, app, isPackaged ? "packaged" : "development").run(
      args.filter((arg) => arg !== "--packaged"),
    );
  }

  get #scheme() {
    const server = this.#build === "packaged" ? "preview" : "http://127.0.0.1:1";
    return appFor(this.#app.project, server).scheme;
  }

  protected override get startUsage() {
    return "start [--packaged]";
  }

  protected override get healthyWithin() {
    const isSlow = process.platform === "darwin" || this.#app.server !== undefined;
    return isSlow ? 60_000 : super.healthyWithin;
  }

  protected async checkDependencies() {
    await this.#app.ensureElectron();
    await browser.check();
    if (this.#build === "packaged") {
      const { project } = this.#app;
      await access(packagedAppImage(project)).catch(() => {
        throw new Error(
          `Run pnpm --filter @${project.product}/desktop package before start --packaged.`,
        );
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
      const shortName = shortNameOf(run.directory);
      await rm(shortName, { force: true });
      await symlink(run.directory, shortName);
      return {
        file: packagedAppImage(this.#app.project),
        args: [...debugging, offlinePostHog],
        cwd: run.directory,
        env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: "1", TMPDIR: shortName },
      };
    }
    const app = join(run.directory, "app");
    const { samples, server: script } = this.#app;
    const serverPort = await freePort();
    const server = `http://127.0.0.1:${serverPort}` as const;
    await heavyStep("the desktop build", { memoryMiB: desktopBuildMemoryMiB }, () =>
      buildDesktop(this.#app.project, app, server),
    );
    const { mode } = await this.#app.sandboxMode(app);
    await writeFile(
      join(run.directory, "desktop.json"),
      JSON.stringify({ build: "development", sandbox: mode, server }),
    );
    const electron = electronIn(this.#app.project.directory);
    const electronArgs = [...debugging, ...(mode === "unsandboxed" ? ["--no-sandbox"] : []), app];
    const serves = samples
      ? [fileURLToPath(new URL("./run-samples.ts", import.meta.url)), "--module", samples]
      : [fileURLToPath(script!)];
    return {
      file: process.execPath,
      args: [...serves, "--port", String(serverPort), "--", electron, ...electronArgs],
      cwd: run.directory,
    };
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
      const pages = `${this.#scheme}://app/`;
      return targets.some(({ type, url }) => type === "page" && url.startsWith(pages));
    } catch {
      return false;
    }
  }

  protected override async cleanup(directory: string) {
    await browser.close(directory);
    await rm(shortNameOf(directory), { force: true });
  }

  protected override targetCommands() {
    const scheme = this.#scheme;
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
        return ["eval", `(location.assign(${JSON.stringify(path)}), "opened")`];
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

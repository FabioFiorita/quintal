import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { askCommand } from "./ask.ts";
import { BrowserDriver, type ReadRun } from "./browser.ts";
import { featuresCommand, VerifyCli, type VerifyCommand, type VerifyRun } from "./verify-cli.ts";

export interface WebApp {
  /** The app's Vite folder, like apps/tastik/web. */
  readonly directory: string;
  /** The path that answers once the app is up, like "/app/". */
  readonly home: string;
  /** The app's features.ts; see `featuresCommand`. */
  readonly features: URL;
  /** Variables both ways of starting add for this run, such as its Vite cache. */
  env(run: VerifyRun): NodeJS.ProcessEnv;
  /** How `start --server` serves the app with the product's test server, when it has one. */
  readonly server?: {
    /** A script that takes --port and serves the app and the server on that port. */
    readonly script: URL;
    readonly env: NodeJS.ProcessEnv;
  };
  /** True when Vite also runs the product's real server with sample data, which `ask` commands. */
  readonly sampleServer?: true;
  /** Commands only this app needs, such as reading its local integrations. */
  commands(browser: BrowserDriver, readRun: ReadRun): Record<string, VerifyCommand>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const exec = promisify(execFile);
const browser = new BrowserDriver({
  initScript: fileURLToPath(new URL("./browser-setup.js", import.meta.url)),
});

export class VerifyWeb extends VerifyCli {
  readonly #app: WebApp;
  readonly #withServer: boolean;

  constructor(name: string, app: WebApp, withServer: boolean) {
    super(join(root, ".verify", `${name}-web`));
    this.#app = app;
    this.#withServer = withServer;
  }

  static async cli(name: string, app: WebApp, args: string[]) {
    const withServer = args.includes("--server");
    if (withServer && (args[0] !== "start" || !app.server)) {
      console.error(app.server ? "Use --server only with start." : `${name} has no --server.`);
      return 1;
    }
    return new VerifyWeb(name, app, withServer).run(args.filter((arg) => arg !== "--server"));
  }

  get #vite() {
    return join(this.#app.directory, "node_modules/.bin/vite");
  }

  protected override get startUsage() {
    return this.#app.server ? "start [--server]" : "start";
  }

  protected async checkDependencies() {
    try {
      await exec(this.#vite, ["--version"], { cwd: this.#app.directory });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the web app.", {
        cause,
      });
    }
  }

  protected async launch(run: VerifyRun) {
    const { directory, server } = this.#app;
    const env = { ...process.env, ...this.#app.env(run) };
    if (this.#withServer && server) {
      return {
        file: process.execPath,
        args: [fileURLToPath(server.script), "--port", String(run.port)],
        cwd: directory,
        env: { ...env, ...server.env },
      };
    }
    return {
      file: this.#vite,
      args: ["--host", "127.0.0.1", "--port", String(run.port), "--strictPort"],
      cwd: directory,
      env,
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}${this.#app.home}`, {
        signal: AbortSignal.timeout(500),
      });
      return response.ok && response.headers.get("content-type")?.startsWith("text/html") === true;
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    const readRun = (id: string) => this.readRun(id);
    const driving = browser.commands(readRun);
    const heading = browser.commandFor(readRun)("heading", 0, () => ["wait", "h1"]);
    return {
      features: featuresCommand(this.#app.features),
      ...driving,
      ...(this.#app.sampleServer && {
        open: {
          usage: driving.open.usage,
          run: async (args: string[], id: string) => {
            const opened = await driving.open.run(args, id);
            await heading.run([], id);
            return opened;
          },
        },
      }),
      inspect: browser.commandFor(readRun)("inspect", 0, () => [
        "eval",
        `({
          path: location.pathname,
          language: document.documentElement.lang,
          title: document.title,
          heading: document.querySelector("h1")?.textContent ?? null,
          viewportWidth: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
        })`,
      ]),
      ...browser.pageCommands(readRun),
      offline: browser.commandFor(readRun)("offline <on|off>", 1, ([state]) => {
        if (state !== "on" && state !== "off") throw new Error("Use offline on or offline off.");
        return ["set", "offline", state];
      }),
      ...(this.#app.sampleServer && {
        ask: askCommand(async (id) => (await readRun(id))?.url),
      }),
      ...this.#app.commands(browser, readRun),
    };
  }
}

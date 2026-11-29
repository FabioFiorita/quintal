import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { BrowserDriver } from "./browser.ts";
import { type Readiness, responds } from "./http.ts";
import { VerifyCli, type VerifyRun } from "./verify-cli.ts";

const exec = promisify(execFile);

interface WebOptions {
  source: string;
  worker: (stateRoot: string) => VerifyCli;
  readiness: Readiness;
  env: (run: VerifyRun, workerUrl: string | undefined) => NodeJS.ProcessEnv;
  initScript?: string;
  offline?: boolean;
}

export class VerifyViteWeb extends VerifyCli {
  protected readonly browser: BrowserDriver;
  private readonly options: WebOptions;
  private readonly vite: string;

  constructor(stateRoot: string, options: WebOptions) {
    super(stateRoot);
    this.options = options;
    this.vite = join(options.source, "node_modules/.bin/vite");
    this.browser = new BrowserDriver({ initScript: options.initScript });
  }

  protected async checkDependencies() {
    try {
      await exec(this.vite, ["--version"], { cwd: this.options.source });
      await this.browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the web app.", {
        cause,
      });
    }
  }

  protected async launch(run: VerifyRun) {
    const worker = this.options.offline
      ? undefined
      : await this.options.worker(join(run.directory, "worker")).start("default");
    return {
      file: this.vite,
      args: ["--host", "127.0.0.1", "--port", String(run.port), "--strictPort"],
      cwd: this.options.source,
      env: { ...process.env, ...this.options.env(run, worker?.url) },
    };
  }

  protected async healthy(run: VerifyRun) {
    if (!(await responds(run.url))) return false;
    // Later commands can omit startup options. The run directory records whether a Worker started.
    if (!existsSync(join(run.directory, "worker"))) return true;
    return responds(`${run.url}${this.options.readiness.path}`, this.options.readiness.check);
  }

  protected override async cleanup(directory: string) {
    try {
      await this.browser.close(directory);
    } finally {
      await this.options.worker(join(directory, "worker")).stop("default");
    }
  }

  protected override targetCommands() {
    return this.browser.commands((id) => this.readRun(id));
  }
}

import { execFile } from "node:child_process";
import { copyFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { type Readiness, responds } from "./http.ts";
import { VerifyCli, type VerifyRun } from "./verify-cli.ts";

const exec = promisify(execFile);
const env = { ...process.env, WRANGLER_SEND_METRICS: "false" };

export class VerifyWranglerWorker extends VerifyCli {
  private readonly source: string;
  private readonly wrangler: string;
  private readonly readiness: Readiness;

  constructor(stateRoot: string, source: string, readiness: Readiness) {
    super(stateRoot);
    this.source = source;
    this.wrangler = join(source, "node_modules/.bin/wrangler");
    this.readiness = readiness;
  }

  protected async checkDependencies() {
    if (process.versions.node.split(".")[0] !== "24") {
      throw new Error("Use Node 24 from the repository's .node-version.");
    }
    try {
      await exec(this.wrangler, ["--version"], { cwd: this.source, env });
    } catch (cause) {
      throw new Error(
        "Wrangler could not start. Run pnpm install --frozen-lockfile at the repository root.",
        { cause },
      );
    }
  }

  protected async launch(run: VerifyRun) {
    // Wrangler resolves local environment files relative to the copied config.
    await Promise.all([
      copyFile(join(this.source, "wrangler.jsonc"), join(run.directory, "wrangler.jsonc")),
      symlink(join(this.source, "src"), join(run.directory, "src"), "dir"),
    ]);
    const local = ["--local", "--persist-to", join(run.directory, "d1")];
    const runEnv = { ...env, WRANGLER_LOG_PATH: join(run.directory, "wrangler.log") };
    await this.prepareWorker(run, (args) =>
      exec(this.wrangler, [...args, ...local], { cwd: run.directory, env: runEnv }),
    );
    return {
      file: this.wrangler,
      args: [
        "dev",
        ...local,
        "--ip",
        "127.0.0.1",
        "--port",
        String(run.port),
        "--inspector-port",
        "0",
      ],
      cwd: run.directory,
      env: runEnv,
    };
  }

  protected async prepareWorker(_run: VerifyRun, _wrangler: (args: string[]) => Promise<unknown>) {
    return;
  }

  protected healthy(run: VerifyRun) {
    return responds(`${run.url}${this.readiness.path}`, this.readiness.check);
  }
}

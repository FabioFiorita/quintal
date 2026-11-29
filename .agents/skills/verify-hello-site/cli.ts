import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BrowserDriver } from "../../../tooling/verify/browser.ts";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const site = join(root, "apps/hello/site");
const astro = join(site, "node_modules/.bin/astro");
const wrangler = join(site, "node_modules/.bin/wrangler");
const exec = promisify(execFile);
const browser = new BrowserDriver();

class VerifyHelloSite extends VerifyCli {
  protected async checkDependencies() {
    try {
      await exec(astro, ["--version"], { cwd: site });
      await exec(wrangler, ["--version"], { cwd: site });
      await browser.check();
    } catch (cause) {
      throw new Error("Run pnpm install --frozen-lockfile before verifying the site.", { cause });
    }
  }

  protected async launch(run: VerifyRun) {
    const assets = join(run.directory, "site");
    await exec(astro, ["build", "--outDir", assets], {
      cwd: site,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" },
    });
    return {
      file: wrangler,
      args: [
        "dev",
        "--local",
        "--assets",
        assets,
        "--ip",
        "127.0.0.1",
        "--port",
        String(run.port),
        "--inspector-port",
        "0",
        "--persist-to",
        join(run.directory, "worker"),
      ],
      cwd: site,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: "false",
        WRANGLER_LOG_PATH: join(run.directory, "wrangler.log"),
      },
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(run.url, { signal: AbortSignal.timeout(500) });
      return response.ok && response.headers.get("content-type")?.startsWith("text/html") === true;
    } catch {
      return false;
    }
  }

  protected override cleanup(directory: string) {
    return browser.close(directory);
  }

  protected override targetCommands() {
    return browser.commands((id) => this.readRun(id));
  }
}

process.exitCode = await new VerifyHelloSite(join(root, ".verify/hello-site")).run(
  process.argv.slice(2),
);

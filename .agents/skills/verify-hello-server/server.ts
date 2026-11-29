import { execFile } from "node:child_process";
import { copyFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { VerifyCli, type VerifyRun } from "../../../tooling/verify/verify-cli.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const server = join(root, "apps/hello/server");
const wrangler = join(server, "node_modules/.bin/wrangler");
const exec = promisify(execFile);
const env = { ...process.env, WRANGLER_SEND_METRICS: "false" };

export class VerifyHelloServer extends VerifyCli {
  protected async checkDependencies() {
    if (process.versions.node.split(".")[0] !== "24") {
      throw new Error("Use Node 24 from the repository's .node-version.");
    }
    try {
      await exec(wrangler, ["--version"], { cwd: server, env });
    } catch (error) {
      throw new Error(
        "Wrangler could not start. Run pnpm install --frozen-lockfile at the repository root.",
        {
          cause: error,
        },
      );
    }
  }

  protected async launch(run: VerifyRun) {
    await Promise.all([
      copyFile(join(server, "wrangler.jsonc"), join(run.directory, "wrangler.jsonc")),
      symlink(join(server, "src"), join(run.directory, "src"), "dir"),
      symlink(join(server, "migrations"), join(run.directory, "migrations"), "dir"),
    ]);
    const data = join(run.directory, "d1");
    const local = ["--local", "--persist-to", data];
    const runEnv = { ...env, WRANGLER_LOG_PATH: join(run.directory, "wrangler.log") };
    await exec(wrangler, ["d1", "migrations", "apply", "DB", ...local], {
      cwd: run.directory,
      env: runEnv,
    });
    return {
      file: wrangler,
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

  protected async healthy(run: VerifyRun) {
    try {
      const response = await fetch(`${run.url}/health`, { signal: AbortSignal.timeout(500) });
      return response.ok && (await response.json()).status === "ok";
    } catch {
      return false;
    }
  }

  protected override targetCommands() {
    return {
      request: {
        usage: "request <METHOD> <path> [json]",
        run: async (args: string[], id: string) => {
          const [method, path, body] = args;
          if (!method || !path?.startsWith("/") || args.length > 3) {
            throw new Error("Use request <METHOD> <path> [json], with a path starting with /.");
          }
          const run = await this.readRun(id);
          if (!run) throw new Error(`Run start --run ${id} before making a request.`);
          const response = await fetch(`${run.url}${path}`, {
            method,
            body,
            headers: body === undefined ? undefined : { "content-type": "application/json" },
            signal: AbortSignal.timeout(5_000),
          }).catch((error) => {
            throw new Error(`Request failed. Check status and logs --run ${id}.`, { cause: error });
          });
          const result: unknown = response.headers.get("content-type")?.includes("application/json")
            ? await response.json()
            : await response.text();
          return { status: response.status, body: result };
        },
      },
    };
  }
}

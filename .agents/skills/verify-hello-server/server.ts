import { symlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Readiness } from "../../../tooling/verify/http.ts";
import type { VerifyRun } from "../../../tooling/verify/verify-cli.ts";
import { VerifyWranglerWorker } from "../../../tooling/verify/wrangler-worker.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const server = join(root, "apps/hello/server");

export const helloReadiness: Readiness = {
  path: "/health",
  check: async (response) => (await response.json()).status === "ok",
};

export class VerifyHelloServer extends VerifyWranglerWorker {
  constructor(stateRoot: string) {
    super(stateRoot, server, helloReadiness);
  }

  protected override async prepareWorker(
    run: VerifyRun,
    wrangler: (args: string[]) => Promise<unknown>,
  ) {
    await symlink(join(server, "migrations"), join(run.directory, "migrations"), "dir");
    await wrangler(["d1", "migrations", "apply", "DB"]);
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

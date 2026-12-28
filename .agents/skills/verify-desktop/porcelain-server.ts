import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { startWorld } from "../../../apps/porcelain/web/testing/world.ts";

const { values, positionals } = parseArgs({
  options: { port: { type: "string" } },
  allowPositionals: true,
});
const [electron, ...args] = positionals;
if (!electron || !values.port) {
  throw new Error("Run as porcelain-server.ts --port <port> -- <electron> <args…>.");
}

const folder = mkdtempSync(join(tmpdir(), "porcelain-world-"));
process.once("exit", () => rmSync(folder, { recursive: true, force: true }));
await startWorld({ folder, port: values.port });

const app = spawn(electron, args, { stdio: "inherit" });
app.once("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => app.kill(signal));

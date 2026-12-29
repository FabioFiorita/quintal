import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { startAway } from "../../../apps/porcelain/server/testing-away.ts";
import { pagesIn, startWorld } from "../../../apps/porcelain/web/testing/world.ts";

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
const app = args.at(-1) ?? "";
const away = await startAway({ folder, pages: pagesIn(join(app, "../account")) });
process.env.PORCELAIN_ACCOUNT_URL = away.origin;
process.env.PORCELAIN_WEB_DIR = join(app, "renderer");
const world = await startWorld({ folder, port: values.port, tunnels: away.tunnels });
const computer = await away.link(world);
process.on("SIGUSR1", () => computer.turn("off"));
process.on("SIGUSR2", () => computer.turn("on"));

const shown = spawn(electron, [...away.chromiumArguments, ...args], { stdio: "inherit" });
shown.once("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => shown.kill(signal));

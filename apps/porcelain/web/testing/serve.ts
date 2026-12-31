import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { startWorld } from "./world.ts";

const { values, positionals } = parseArgs({
  options: {
    port: { type: "string", default: "4940" },
    fresh: { type: "boolean" },
    "no-pages": { type: "boolean" },
  },
  allowPositionals: true,
});
const web = fileURLToPath(new URL("..", import.meta.url));
const pages = join(web, "dist/app");
if (!values["no-pages"]) execFileSync("pnpm", ["build:local"], { cwd: web, stdio: "ignore" });
const folder = mkdtempSync(join(tmpdir(), "porcelain-world-"));
process.once("exit", () => rmSync(folder, { recursive: true, force: true }));

const { fresh, port } = values;
const { url, person, turn } = await startWorld({ folder, pages, fresh, port: Number(port) });
console.log(fresh ? url : `${url}/start/review`);
console.log(`Sign in as ${person.email} with the password ${person.password}.`);
process.on("SIGUSR1", () => turn("off"));
process.on("SIGUSR2", () => turn("on"));

const [command, ...args] = positionals;
const env = { ...process.env };
const app = command && spawn(command, args, { stdio: "inherit", env });
process.env.HOME = join(folder, "home");
for (const name of [".claude-work", ".codex-work"]) {
  mkdirSync(join(process.env.HOME, name), { recursive: true });
}
if (app) app.once("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => (app ? app.kill(signal) : process.exit()));
}

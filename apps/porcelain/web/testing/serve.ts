import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { startWorld } from "./world.ts";

const { values } = parseArgs({
  options: { port: { type: "string", default: "4940" }, fresh: { type: "boolean" } },
});
const folder = mkdtempSync(join(tmpdir(), "porcelain-world-"));
process.once("exit", () => rmSync(folder, { recursive: true, force: true }));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => process.exit());

const { url } = await startWorld({ folder, ...values });
console.log(values.fresh ? url : `${url}/start/explainer`);

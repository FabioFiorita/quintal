import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { serveOnPort } from "@quintal/api/sandbox/serve";

const { values, positionals } = parseArgs({
  options: { module: { type: "string" }, port: { type: "string" } },
  allowPositionals: true,
});
const [file, ...args] = positionals;
await serveOnPort(values.module!, Number(values.port));

const app = spawn(file!, args, { stdio: "inherit" });
app.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    app.kill("SIGTERM");
    process.exit(0);
  });
}

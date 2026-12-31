import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { dataDirFor } from "../config.ts";
import { run } from "../run.ts";
import { daemonHome } from "./home.ts";
import { backgroundService, type Runner, type ServiceDefinition } from "./service.ts";

export { daemonHome } from "./home.ts";
export type { Runner } from "./service.ts";

const serviceName = "com.fabiofiorita.porcelain.v2.daemon";

const runCommand = (command: string, args: readonly string[]) =>
  run(command, args, { cwd: homedir(), timeout: 30_000 }).catch((error: unknown) => {
    const said = error instanceof Error && "stderr" in error ? String(error.stderr).trim() : "";
    throw said ? new Error(said, { cause: error }) : error;
  });

export async function loginPath() {
  const shell = process.env.SHELL ?? "/bin/sh";
  const asked = await run(shell, ["-ilc", "/usr/bin/env"], {
    cwd: homedir(),
    timeout: 10_000,
  }).then(
    ({ stdout }) => /^PATH=(.+)$/m.exec(stdout.toString("utf8"))?.[1],
    () => undefined,
  );
  return asked ?? process.env.PATH ?? "/usr/bin:/bin";
}

export function daemonInBackground(
  dataDir: string,
  define: () => Promise<Pick<ServiceDefinition, "program" | "environment">>,
): Runner {
  const home = daemonHome(dataDir);
  const suffix = createHash("sha256").update(dataDir).digest("hex").slice(0, 8);
  return backgroundService({
    platform: process.platform,
    home: homedir(),
    uid: process.getuid?.() ?? 0,
    name: dataDir === dataDirFor(undefined) ? serviceName : `${serviceName}.${suffix}`,
    run: runCommand,
    define: async () => ({ ...(await define()), log: home.log }),
    listening: (begin) => home.listening(begin),
  });
}

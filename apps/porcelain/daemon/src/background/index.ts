import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { appIds } from "@porcelain/contracts";
import { accountOrigin, dataDirFor, environmentOf } from "../config.ts";
import { run } from "../run.ts";
import { daemonHome } from "./home.ts";
import { backgroundService, type Runner, type ServiceDefinition } from "./service.ts";

export { daemonHome } from "./home.ts";
export type { Runner } from "./service.ts";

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
  server = accountOrigin(),
): Runner {
  const home = daemonHome(dataDir);
  const appId = appIds[environmentOf(server)];
  const suffix = createHash("sha256").update(dataDir).digest("hex").slice(0, 8);
  return backgroundService({
    platform: process.platform,
    home: homedir(),
    uid: process.getuid?.() ?? 0,
    name: `${appId}.daemon${dataDir === dataDirFor(undefined, server) ? "" : `.${suffix}`}`,
    run: runCommand,
    define: async () => ({ ...(await define()), appId, log: home.log }),
    listening: (begin) => home.listening(begin),
  });
}

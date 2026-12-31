import { homedir } from "node:os";
import { protocolVersion, type MachineStatus } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { outputOf } from "../../run.ts";

const fromHome = { cwd: homedir(), timeout: 10_000 };

async function toolStatus(command: string, signInArgs: readonly string[]) {
  const [version, signedIn] = await Promise.all([
    outputOf(command, ["--version"], fromHome),
    outputOf(command, signInArgs, fromHome),
  ]);
  return { version, signedIn: signedIn !== null };
}

export async function machineStatus({
  store,
  machine,
  command,
  findAccounts,
}: DaemonContext): Promise<MachineStatus> {
  const [claude, codex, claudeAccounts, codexAccounts] = await Promise.all([
    toolStatus("claude", ["auth", "status"]),
    toolStatus("codex", ["login", "status"]),
    findAccounts("claude"),
    findAccounts("codex"),
  ]);
  return {
    id: store.machineId,
    name: machine.name,
    protocolVersion,
    command,
    tools: { claude, codex },
    claudeAccounts,
    codexAccounts,
  };
}

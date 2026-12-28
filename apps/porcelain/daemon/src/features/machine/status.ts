import { homedir } from "node:os";
import { protocolVersion, type MachineStatus } from "@porcelain/contracts";
import type { DaemonContext } from "../../context.ts";
import { run, RunError } from "../../run.ts";

const statusTimeout = 10_000;

async function outputOf(command: string, args: readonly string[]) {
  try {
    const { stdout } = await run(command, args, { cwd: homedir(), timeout: statusTimeout });
    return stdout.toString("utf8").trim();
  } catch (error) {
    if (error instanceof RunError) return null;
    throw error;
  }
}

async function toolStatus(command: string, signInArgs: readonly string[]) {
  const [version, signedIn] = await Promise.all([
    outputOf(command, ["--version"]),
    outputOf(command, signInArgs),
  ]);
  return { version, signedIn: signedIn !== null };
}

export async function machineStatus({
  store,
  cloud,
  machine,
}: DaemonContext): Promise<MachineStatus> {
  const [claude, codex] = await Promise.all([
    toolStatus("claude", ["auth", "status"]),
    toolStatus("codex", ["login", "status"]),
  ]);
  return {
    id: store.machineId,
    name: machine.name,
    protocolVersion,
    tools: { claude, codex },
    cloud: cloud !== null,
  };
}

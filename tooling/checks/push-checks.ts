import { spawnSync } from "node:child_process";
import { heavyStep, type Need } from "../verify/machine.ts";

/**
 * The pre-push checks. The type check alone starts about five `tsc` processes at 1–2 GB each.
 * On 8 Dec 2026 two pushes ran it at once beside an Android build and two emulators, and the
 * kernel killed an agent. So the checks wait for the machine's build slot, the one the verify
 * builds take, and pushes and builds from every worktree and session take turns.
 */
export const pushChecks = [
  ["pnpm", "lint"],
  ["pnpm", "format:check"],
  ["pnpm", "typecheck"],
] as const;

export const pushChecksNeed: Need = { memoryMiB: 6144 };

type Run = (command: readonly string[]) => number;

function runCommand([command, ...args]: readonly string[]) {
  const result = spawnSync(command!, args, { stdio: "inherit" });
  if (result.error) console.error(`Could not run ${command}: ${result.error.message}`);
  return result.status ?? 1;
}

/** Runs each check in order inside the build slot and returns the first failing status, or 0. */
export function runPushChecks(run: Run = runCommand) {
  return heavyStep("the pre-push checks", pushChecksNeed, async () => {
    for (const command of pushChecks) {
      const status = run(command);
      if (status !== 0) return status;
    }
    return 0;
  });
}

if (import.meta.main) {
  try {
    process.exitCode = await runPushChecks();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}

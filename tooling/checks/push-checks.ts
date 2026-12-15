import { spawnSync } from "node:child_process";
import { heavyStep, type Need } from "../verify/machine.ts";

// CI typechecks affected packages and their dependents. Keep local pushes out of
// the parallel TypeScript builds that compete with native builds for memory.
export const pushChecks = [
  ["pnpm", "lint"],
  ["pnpm", "format:check"],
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

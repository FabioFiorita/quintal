import { spawnSync } from "node:child_process";
import { heavyStep } from "../../verify/machine.ts";

process.exitCode = await heavyStep("the video render", { memoryMiB: 4096 }, async () => {
  const { error, status } = spawnSync("remotion", ["render", ...process.argv.slice(2)], {
    stdio: "inherit",
  });
  if (error) throw error;
  return status ?? 1;
});

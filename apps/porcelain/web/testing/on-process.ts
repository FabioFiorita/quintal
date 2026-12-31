import { spawn } from "node:child_process";
import type { Socket } from "node:net";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

export async function worldOnProcess() {
  const script = fileURLToPath(new URL("serve.ts", import.meta.url));
  const world = spawn(process.execPath, [script, "--port", "0", "--no-pages"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  process.once("exit", () => void world.kill());
  for await (const line of createInterface({ input: world.stdout })) {
    const [address] = /^http:\/\/localhost:\d+/.exec(line) ?? [];
    if (!address) continue;
    world.unref();
    (world.stdout as Socket).unref();
    return address;
  }
  throw new Error("The test world didn't start.");
}

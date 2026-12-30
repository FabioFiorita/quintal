import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { androidTool } from "./android.ts";

export interface Phone {
  /** The agent-device command for this phone, with its own arguments. */
  readonly command: readonly [string, ...string[]];
  readonly serial: string;
  /** The adb server that sees the phone. */
  readonly adbPort: number;
}

const exec = promisify(execFile);

/** The adb servers to look in: the one the shell names, a Simlock pool's, then adb's usual one. */
async function adbPorts() {
  const pool = await readFile(join(homedir(), ".simlock/adb-server.json"), "utf8").then(
    (text) => (JSON.parse(text) as { port: number }).port,
    () => undefined,
  );
  return [Number(process.env["ANDROID_ADB_SERVER_PORT"]) || undefined, pool, 5037];
}

/** Finds the one booted Android phone an agent-device command drives, and the adb server that sees it. */
export async function findPhone(device: string): Promise<Phone> {
  const command = device.trim().split(/\s+/) as [string, ...string[]];
  const [file, ...prefix] = command;
  const listed = await exec(file, [...prefix, "devices", "--json"], { timeout: 30_000 });
  const { data } = JSON.parse(listed.stdout) as {
    data: { devices: { platform: string; id: string; booted: boolean }[] };
  };
  const booted = data.devices.filter(({ booted, platform }) => booted && platform === "android");
  const [phone] = booted;
  if (!phone || booted.length > 1)
    throw new Error(
      `"${device}" sees ${booted.length} booted Android phones. Pass a command bound to one, such as the one your device tool returned.`,
    );
  for (const adbPort of await adbPorts()) {
    if (!adbPort) continue;
    const { stdout } = await exec(androidTool("adb"), ["-P", String(adbPort), "devices"]);
    if (stdout.includes(`${phone.id}\tdevice`)) return { command, serial: phone.id, adbPort };
  }
  throw new Error(
    `No adb server on this machine sees ${phone.id}. Set ANDROID_ADB_SERVER_PORT to the one that does.`,
  );
}

interface Seen {
  readonly type: string;
  readonly label: string;
}

/** What the app itself shows in agent-device's `snapshot --json`, without the system bars. */
export function screenIn(json: string, packageName: string): Seen[] {
  const { data } = JSON.parse(json) as {
    data: { nodes?: { type?: string; label?: string; bundleId?: string }[] };
  };
  return (data.nodes ?? [])
    .filter(({ bundleId }) => bundleId === packageName)
    .map(({ type = "", label = "" }) => ({ type, label }));
}

/** Whether a screen has words on it and nothing still loading. */
export function isReady(screen: readonly Seen[]) {
  return screen.some(({ label }) => label) && !screen.some(({ type }) => /progress/i.test(type));
}

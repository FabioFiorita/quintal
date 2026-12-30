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

/** The serial in the answer to agent-device's `open --json`, when it drives one Android phone and no other fits. */
export function serialIn(json: string) {
  const { data } = JSON.parse(json) as {
    data: { platform?: string; serial?: string; selection?: { candidateCount?: number } };
  };
  const others = (data.selection?.candidateCount ?? 1) > 1;
  return data.platform === "android" && !others ? data.serial : undefined;
}

/**
 * Finds the Android phone an agent-device command drives, and the adb server that sees it. It opens
 * Settings to ask, because `devices` lists the phones of every agent that shares the device tool.
 */
export async function findPhone(device: string): Promise<Phone> {
  const command = device.trim().split(/\s+/) as [string, ...string[]];
  const [file, ...prefix] = command;
  const opened = await exec(file, [...prefix, "open", "com.android.settings", "--json"], {
    timeout: 60_000,
  });
  const serial = serialIn(opened.stdout);
  if (!serial)
    throw new Error(
      `"${device}" isn't bound to one Android phone. Pass a command that is, such as the one your device tool returned.`,
    );
  for (const adbPort of await adbPorts()) {
    if (!adbPort) continue;
    const { stdout } = await exec(androidTool("adb"), ["-P", String(adbPort), "devices"]);
    if (stdout.includes(`${serial}\tdevice`)) return { command, serial, adbPort };
  }
  throw new Error(
    `No adb server on this machine sees ${serial}. Set ANDROID_ADB_SERVER_PORT to the one that does.`,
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

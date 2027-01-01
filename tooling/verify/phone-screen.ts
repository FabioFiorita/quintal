import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { androidTool } from "./android.ts";

export interface Phone {
  readonly command: readonly [string, ...string[]];
  readonly serial: string;
  readonly adbPort: number;
}

const exec = promisify(execFile);

async function adbPorts() {
  const pool = await readFile(join(homedir(), ".simlock/adb-server.json"), "utf8").then(
    (text) => (JSON.parse(text) as { port: number }).port,
    () => undefined,
  );
  return [Number(process.env["ANDROID_ADB_SERVER_PORT"]) || undefined, pool, 5037];
}

export function serialIn(json: string) {
  const { data } = JSON.parse(json) as {
    data: { platform?: string; serial?: string; selection?: { candidateCount?: number } };
  };
  const others = (data.selection?.candidateCount ?? 1) > 1;
  return data.platform === "android" && !others ? data.serial : undefined;
}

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

export function screenIn(json: string, packageName: string): Seen[] {
  const { data } = JSON.parse(json) as {
    data: { nodes?: { type?: string; label?: string; bundleId?: string }[] };
  };
  return (data.nodes ?? [])
    .filter(({ bundleId }) => bundleId === packageName)
    .map(({ type = "", label = "" }) => ({ type, label }));
}

export function isReady(screen: readonly Seen[]) {
  return screen.some(({ label }) => label) && !screen.some(({ type }) => /progress/i.test(type));
}

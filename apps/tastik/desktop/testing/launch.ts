import { execFile } from "node:child_process";
import { access, mkdtemp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { _electron, type ElectronApplication } from "playwright";
import { desktopDirectory } from "../scripts/build.ts";

const exec = promisify(execFile);
const electron = join(desktopDirectory, "node_modules/electron/dist/electron");
export const stateRoot = resolve(desktopDirectory, "../../../.verify");

export type SandboxMode = "sandboxed" | "unsandboxed";

export async function ensureElectron() {
  if (process.platform !== "linux") throw new Error("Tastik desktop verification is Linux-only.");
  try {
    await access(electron);
  } catch {
    await exec(join(desktopDirectory, "node_modules/.bin/install-electron"), [], {
      cwd: desktopDirectory,
      env: { ...process.env, ELECTRON_CACHE: join(stateRoot, "electron-cache") },
    }).catch((cause: unknown) => {
      throw new Error(
        "Electron could not be downloaded. Run pnpm install --frozen-lockfile and check network access.",
        { cause },
      );
    });
  }
}

export async function launchDesktop(
  app: string,
  sandbox: SandboxMode,
  {
    args = [],
    display = "headless",
    profile,
    link,
  }: { args?: string[]; display?: "headless" | "screen"; profile?: string; link?: string } = {},
): Promise<ElectronApplication> {
  const userData = profile ?? (await newProfile());
  return _electron.launch({
    executablePath: electron,
    args: [
      ...(display === "headless" ? ["--ozone-platform=headless"] : []),
      ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
      `--user-data-dir=${userData}`,
      ...args,
      app,
      ...(link === undefined ? [] : [link]),
    ],
    env: electronEnvironment(),
  });
}

export function newProfile() {
  return mkdtemp(join(stateRoot, "desktop-profile-"));
}

function electronEnvironment() {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => name !== "ELECTRON_RUN_AS_NODE" && name !== "ELECTRON_DISABLE_SANDBOX",
    ),
  ) as Record<string, string>;
}

export async function openLink(
  app: string,
  sandbox: SandboxMode,
  { profile, link }: { profile: string; link: string },
) {
  await exec(
    electron,
    [
      "--ozone-platform=headless",
      ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
      `--user-data-dir=${profile}`,
      app,
      link,
    ],
    { env: electronEnvironment(), timeout: 30_000 },
  );
}

export async function sandboxMode(app: string): Promise<{ mode: SandboxMode; reason?: string }> {
  try {
    const desktop = await launchDesktop(app, "sandboxed");
    const sandboxed = await (
      await desktop.firstWindow()
    ).evaluate(() => !("process" in globalThis));
    await desktop.close();
    if (sandboxed) return { mode: "sandboxed" };
    return { mode: "unsandboxed", reason: "The renderer ran without its sandbox." };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const reason = message.split("\n").find((line) => /sandbox|zygote|namespace/i.test(line));
    if (!reason) throw error;
    return { mode: "unsandboxed", reason };
  }
}

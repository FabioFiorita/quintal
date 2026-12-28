import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { _electron } from "playwright";
import { desktopDirectory } from "../scripts/build.ts";

const exec = promisify(execFile);
const electron = join(desktopDirectory, "node_modules/electron/dist/electron");
const stateRoot = resolve(desktopDirectory, "../../../.verify");

export async function ensureElectron() {
  if (existsSync(electron)) return;
  await exec(join(desktopDirectory, "node_modules/.bin/install-electron"), [], {
    cwd: desktopDirectory,
    env: { ...process.env, ELECTRON_CACHE: join(stateRoot, "electron-cache") },
  });
}

export async function newProfile() {
  await mkdir(stateRoot, { recursive: true });
  return mkdtemp(join(stateRoot, "porcelain-profile-"));
}

function environment() {
  const { ELECTRON_RUN_AS_NODE: _node, ELECTRON_DISABLE_SANDBOX: _sandbox, ...rest } = process.env;
  return { ...rest, PORCELAIN_DATA_DIR: "", PORCELAIN_PORT: "" };
}

const argumentsFor = (app: string, { profile, link }: { profile: string; link?: string }) => [
  "--ozone-platform=headless",
  "--disable-gpu",
  "--password-store=basic",
  `--user-data-dir=${profile}`,
  app,
  ...(link === undefined ? [] : [link]),
];

export type SandboxMode = "sandboxed" | "unsandboxed";

export function launchDesktop(
  app: string,
  sandbox: SandboxMode,
  { profile, link }: { profile: string; link?: string },
) {
  return _electron.launch({
    executablePath: electron,
    args: [
      ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
      "--lang=en-US",
      ...argumentsFor(app, link === undefined ? { profile } : { profile, link }),
    ],
    env: environment(),
  });
}

export async function handOverLink(app: string, running: { profile: string; link: string }) {
  await exec(electron, ["--no-sandbox", ...argumentsFor(app, running)], {
    env: environment(),
    timeout: 30_000,
  });
}

export async function sandboxMode(app: string): Promise<{ mode: SandboxMode }> {
  const profile = await newProfile();
  const sandboxed = await launchDesktop(app, "sandboxed", { profile }).then(
    (desktop) => desktop.close().then(() => true),
    () => false,
  );
  return { mode: sandboxed ? "sandboxed" : "unsandboxed" };
}

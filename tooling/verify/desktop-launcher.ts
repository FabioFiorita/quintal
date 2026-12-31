import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { _electron } from "playwright";
import type { TestProject } from "vitest/node";
import { buildDesktop, type DesktopProject, type LocalServer } from "../release/desktop-build.ts";

const exec = promisify(execFile);
const stateRoot = resolve(import.meta.dirname, "../../.verify");

export type SandboxMode = "sandboxed" | "unsandboxed";

declare module "vitest" {
  interface ProvidedContext {
    desktopApp: string;
    electronSandboxMode: SandboxMode;
  }
}

const isMac = process.platform === "darwin";

export const electronIn = (directory: string) =>
  join(
    directory,
    "node_modules/electron/dist",
    isMac ? "Electron.app/Contents/MacOS/Electron" : "electron",
  );

/** Linux needs no display. A Mac shows the window, and its real Keychain would ask the person. */
export const windowFlags = isMac
  ? ["--use-mock-keychain"]
  : // Without a display the GPU process can restart, and a video that was loading fails.
    ["--ozone-platform=headless", "--disable-gpu"];

async function newProfile() {
  await mkdir(stateRoot, { recursive: true });
  return mkdtemp(join(stateRoot, "desktop-profile-"));
}

export function desktopLauncher(desktop: DesktopProject, own: Record<string, string> = {}) {
  const { directory } = desktop;
  const electron = electronIn(directory);
  const dropped = new Set(["ELECTRON_RUN_AS_NODE", "ELECTRON_DISABLE_SANDBOX"]);
  const kept = Object.entries(process.env).filter(([name]) => !dropped.has(name));
  const env = { ...Object.fromEntries(kept), ...own } as Record<string, string>;

  const argumentsFor = (
    app: string,
    sandbox: SandboxMode,
    { profile, link, flags = [] }: { profile: string; link?: string; flags?: readonly string[] },
  ) => [
    ...windowFlags,
    ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
    "--lang=en-US",
    "--password-store=basic",
    `--user-data-dir=${profile}`,
    ...flags,
    app,
    ...(link === undefined ? [] : [link]),
  ];

  async function ensureElectron() {
    if (process.platform !== "linux" && !isMac)
      throw new Error("Desktop verification runs on Linux and macOS.");
    try {
      await access(electron);
    } catch {
      await exec(join(directory, "node_modules/.bin/install-electron"), [], {
        cwd: directory,
        env: { ...process.env, ELECTRON_CACHE: join(stateRoot, "electron-cache") },
      }).catch((cause: unknown) => {
        throw new Error(
          "Electron could not be downloaded. Run pnpm install --frozen-lockfile and check network access.",
          { cause },
        );
      });
    }
  }

  async function launchDesktop(
    app: string,
    sandbox: SandboxMode,
    {
      profile,
      env: added,
      ...given
    }: {
      profile?: string;
      link?: string;
      flags?: readonly string[];
      env?: Record<string, string>;
    } = {},
  ) {
    const running = { profile: profile ?? (await newProfile()), ...given };
    return _electron.launch({
      executablePath: electron,
      args: argumentsFor(app, sandbox, running),
      env: { ...env, ...added },
    });
  }

  async function handOverLink(app: string, running: { profile: string; link: string }) {
    await exec(electron, argumentsFor(app, "unsandboxed", running), { env, timeout: 30_000 });
  }

  async function sandboxMode(app: string): Promise<{ mode: SandboxMode; reason?: string }> {
    if (isMac) return { mode: "sandboxed" };
    try {
      const desktop = await launchDesktop(app, "sandboxed");
      const page = await desktop.firstWindow();
      const sandboxed = await page.evaluate(() => !("process" in globalThis));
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

  const testSetup = (server: LocalServer) => async (project: TestProject) => {
    await ensureElectron();
    const folder = await newProfile();
    const app = join(folder, "app");
    await buildDesktop(desktop, app, server);
    const { mode, reason } = await sandboxMode(app);
    console.info(`Desktop tests: ${mode}${reason ? `\n${reason}` : ""}`);
    project.provide("desktopApp", app);
    project.provide("electronSandboxMode", mode);
    return () => rm(folder, { recursive: true, force: true });
  };

  return { ensureElectron, newProfile, launchDesktop, handOverLink, sandboxMode, testSetup };
}

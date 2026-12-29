import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { _electron } from "playwright";
import type { TestProject } from "vitest/node";

const exec = promisify(execFile);
const stateRoot = resolve(import.meta.dirname, "../../.verify");

export type SandboxMode = "sandboxed" | "unsandboxed";

declare module "vitest" {
  interface ProvidedContext {
    desktopApp: string;
    electronSandboxMode: SandboxMode;
  }
}

async function newProfile() {
  await mkdir(stateRoot, { recursive: true });
  return mkdtemp(join(stateRoot, "desktop-profile-"));
}

export function desktopLauncher(directory: string, own: Record<string, string> = {}) {
  const electron = join(directory, "node_modules/electron/dist/electron");
  const dropped = new Set(["ELECTRON_RUN_AS_NODE", "ELECTRON_DISABLE_SANDBOX"]);
  const kept = Object.entries(process.env).filter(([name]) => !dropped.has(name));
  const env = { ...Object.fromEntries(kept), ...own } as Record<string, string>;

  const argumentsFor = (
    app: string,
    sandbox: SandboxMode,
    { profile, link, flags = [] }: { profile: string; link?: string; flags?: readonly string[] },
  ) => [
    "--ozone-platform=headless",
    "--disable-gpu",
    ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
    "--lang=en-US",
    "--password-store=basic",
    `--user-data-dir=${profile}`,
    ...flags,
    app,
    ...(link === undefined ? [] : [link]),
  ];

  async function ensureElectron() {
    if (process.platform !== "linux") throw new Error("Desktop verification is Linux-only.");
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

  const testSetup =
    (build: (directory: string) => Promise<void>) => async (project: TestProject) => {
      await ensureElectron();
      const folder = await newProfile();
      const app = join(folder, "app");
      await build(app);
      const { mode, reason } = await sandboxMode(app);
      console.info(`Desktop tests: ${mode}${reason ? `\n${reason}` : ""}`);
      project.provide("desktopApp", app);
      project.provide("electronSandboxMode", mode);
      return () => rm(folder, { recursive: true, force: true });
    };

  return { ensureElectron, newProfile, launchDesktop, handOverLink, sandboxMode, testSetup };
}

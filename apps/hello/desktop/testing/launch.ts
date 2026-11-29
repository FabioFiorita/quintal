import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { desktopDirectory } from "../scripts/build.ts";

const exec = promisify(execFile);
const electron = join(desktopDirectory, "node_modules/electron/dist/electron");
const stateRoot = resolve(desktopDirectory, "../../../.verify");

export async function ensureElectron() {
  if (process.platform !== "linux") throw new Error("Hello desktop verification is Linux-only.");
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
    await access(electron);
  }
}

export type SandboxMode = "sandboxed" | "unsandboxed";

export async function electronLaunch(
  directory: string,
  entry: string,
  sandbox: SandboxMode,
  args: string[] = [],
  extraEnv: NodeJS.ProcessEnv = {},
) {
  const tmp = join(directory, "tmp");
  await mkdir(tmp, { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: undefined,
    ELECTRON_DISABLE_SANDBOX: undefined,
    TMPDIR: tmp,
    ...extraEnv,
  };
  const electronArgs = [
    `--user-data-dir=${join(directory, "profile")}`,
    ...(sandbox === "unsandboxed" ? ["--no-sandbox"] : []),
    ...args,
    entry,
  ];
  return {
    file: env.DISPLAY || env.WAYLAND_DISPLAY ? electron : "xvfb-run",
    args: env.DISPLAY || env.WAYLAND_DISPLAY ? electronArgs : ["-a", electron, ...electronArgs],
    cwd: directory,
    env,
  };
}

export async function runElectron(
  launch: Awaited<ReturnType<typeof electronLaunch>>,
  timeout: number,
) {
  const { file, args, cwd, env } = launch;
  const child = spawn(file, args, { cwd, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  const stop = () => {
    if (!child.pid) return;
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
    }
  };
  const abort = AbortSignal.timeout(timeout);
  abort.addEventListener("abort", stop, { once: true });

  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
  });
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    stderr += chunk;
  });
  try {
    const [code] = (await once(child, "close")) as [number | null, NodeJS.Signals | null];
    if (code !== 0) {
      throw Object.assign(
        new Error(abort.aborted ? "Electron timed out." : "Electron exited before finishing."),
        { stderr },
      );
    }
    return { stdout };
  } finally {
    abort.removeEventListener("abort", stop);
  }
}

export async function probeSandbox() {
  await ensureElectron();
  await mkdir(stateRoot, { recursive: true });
  const directory = await mkdtemp(join(stateRoot, "electron-probe-"));
  try {
    const entry = join(directory, "probe.cjs");
    await writeFile(
      join(directory, "preload.cjs"),
      `
      require("electron").contextBridge.exposeInMainWorld("probeSandbox", process.sandboxed);
    `,
    );
    await writeFile(
      entry,
      `
      const { app, BrowserWindow } = require("electron");
      const { join } = require("node:path");
      app.whenReady().then(async () => {
        const window = new BrowserWindow({
          show: false,
          webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, preload: join(__dirname, "preload.cjs") },
        });
        await window.loadURL("data:text/html,<title>Hello sandbox probe</title>");
        if (await window.webContents.executeJavaScript("window.probeSandbox")) app.exit(0);
        else {
          console.error("Electron renderer sandbox is unavailable.");
          app.exit(1);
        }
      }).catch(error => { console.error(error); app.exit(1); });
    `,
    );
    const launch = await electronLaunch(directory, entry, "sandboxed");
    try {
      await runElectron(launch, 10_000);
      return { supported: true } as const;
    } catch (cause) {
      const stderr = (cause as { stderr?: string }).stderr ?? "";
      const reason = stderr
        .split("\n")
        .find((line) =>
          /no usable sandbox|sandbox helper|sandbox is unavailable|zygote_host_impl.*(?:root|namespace)|failed to move to new namespace/i.test(
            line,
          ),
        );
      if (reason) return { supported: false, reason } as const;
      throw new Error(
        `Electron probe could not start. Use a working Linux display or install xvfb-run.\n${stderr}`,
        { cause },
      );
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

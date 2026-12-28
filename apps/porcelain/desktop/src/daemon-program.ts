import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { dataDirFor } from "@porcelain/daemon/config";
import { run } from "@porcelain/daemon/run";
import { companion } from "./companion.ts";
import { asksFor } from "./connection.ts";
import { daemonHome } from "./daemon-home.ts";
import { LocalDaemonError } from "./local-daemon.ts";
import { backgroundService, type RunCommand } from "./service.ts";

const serviceName = "com.fabiofiorita.porcelain.v2.daemon";
const quietly = "--disable-warning=ExperimentalWarning";
const notHere = /^\/Volumes\/|\/AppTranslocation\//;
const fromAppImage = `import(process.env.APPDIR + "/resources/app.asar/daemon.mjs")`;

const runCommand: RunCommand = (command, args) =>
  run(command, args, { cwd: homedir(), timeout: 30_000 }).catch((error: unknown) => {
    const said = error instanceof Error && "stderr" in error ? String(error.stderr).trim() : "";
    throw said ? new Error(said, { cause: error }) : error;
  });

async function loginPath() {
  const shell = process.env.SHELL ?? "/bin/sh";
  const asked = await run(shell, ["-ilc", "/usr/bin/env"], {
    cwd: homedir(),
    timeout: 10_000,
  }).then(
    ({ stdout }) => /^PATH=(.+)$/m.exec(stdout.toString("utf8"))?.[1],
    () => undefined,
  );
  return asked ?? process.env.PATH ?? "/usr/bin:/bin";
}

export function daemonPrograms({
  appFolder,
  version,
  chosenFolder,
  port,
}: {
  appFolder: string;
  version: string;
  chosenFolder: string | undefined;
  port: string;
}) {
  const dataDir = dataDirFor(chosenFolder);
  const home = daemonHome(dataDir);
  const entry = join(appFolder, "daemon.mjs");
  const path = loginPathOnce();

  const environment = async () => ({
    ELECTRON_RUN_AS_NODE: "1",
    PATH: await path(),
    PORCELAIN_APP_VERSION: version,
    PORCELAIN_DATA_DIR: dataDir,
    PORCELAIN_PORT: port,
    PORCELAIN_WEB_DIR: join(appFolder, "renderer"),
  });

  const open = companion({
    lastWords: home.lastWords,
    async spawn() {
      const env = { ...process.env, ...(await environment()) };
      home.clear();
      const log = openSync(home.log, "a");
      const child = spawn(process.execPath, [quietly, entry], {
        cwd: homedir(),
        env,
        stdio: ["ignore", log, log, "ipc"],
      });
      closeSync(log);
      return child;
    },
  });

  async function define() {
    if (notHere.test(process.execPath)) throw new LocalDaemonError("not_installed");
    const { APPIMAGE, APPIMAGE_EXTRACT_AND_RUN } = process.env;
    const { PORCELAIN_WEB_DIR, ...lasting } = await environment();
    if (!APPIMAGE) {
      const program = [process.execPath, quietly, entry];
      return { program, environment: { ...lasting, PORCELAIN_WEB_DIR }, log: home.log };
    }
    return {
      program: [APPIMAGE, quietly, "-e", fromAppImage, "--", "--no-sandbox"],
      environment: APPIMAGE_EXTRACT_AND_RUN ? { ...lasting, APPIMAGE_EXTRACT_AND_RUN } : lasting,
      log: home.log,
    };
  }

  const suffix = createHash("sha256").update(dataDir).digest("hex").slice(0, 8);
  const always = backgroundService({
    platform: process.platform,
    home: homedir(),
    uid: process.getuid?.() ?? 0,
    name: dataDir === dataDirFor(undefined) ? serviceName : `${serviceName}.${suffix}`,
    run: runCommand,
    define,
    listening: (begin) => home.listening(begin),
  });

  return {
    runners: { open, always },
    address: home.address,
    machine: () => home.machine(),
    async answers() {
      const machine = home.machine();
      return machine !== null && (await asksFor(machine)) === "connected";
    },
  };
}

function loginPathOnce() {
  let asked: Promise<string> | undefined;
  return () => (asked ??= loginPath());
}

import { spawn } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { daemonHome, daemonInBackground, loginPath } from "@porcelain/daemon/background";
import { dataDirFor, quietly } from "@porcelain/daemon/config";
import { companion } from "./companion.ts";
import { LocalDaemonError } from "./local-daemon.ts";

const notHere = /^\/Volumes\/|\/AppTranslocation\//;
const fromAppImage = `import(process.env.APPDIR + "/resources/app.asar/daemon.mjs")`;

export function daemonPrograms({
  server,
  appFolder,
  version,
  chosenFolder,
  port,
}: {
  server: string;
  appFolder: string;
  version: string;
  chosenFolder: string | undefined;
  port: string;
}) {
  const dataDir = dataDirFor(chosenFolder, server);
  const home = daemonHome(dataDir);
  const entry = join(appFolder, "daemon.mjs");
  const path = loginPathOnce();

  const environment = async () => ({
    ELECTRON_RUN_AS_NODE: "1",
    PATH: await path(),
    PORCELAIN_ACCOUNT_URL: server,
    PORCELAIN_APP_VERSION: version,
    PORCELAIN_DATA_DIR: dataDir,
    PORCELAIN_PORT: port,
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

  const always = daemonInBackground(
    dataDir,
    async () => {
      if (notHere.test(process.execPath)) throw new LocalDaemonError("not_installed");
      const { APPIMAGE, APPIMAGE_EXTRACT_AND_RUN } = process.env;
      const lasting = await environment();
      if (!APPIMAGE) return { program: [process.execPath, quietly, entry], environment: lasting };
      return {
        program: [APPIMAGE, quietly, "-e", fromAppImage, "--", "--no-sandbox"],
        environment: APPIMAGE_EXTRACT_AND_RUN ? { ...lasting, APPIMAGE_EXTRACT_AND_RUN } : lasting,
      };
    },
    server,
  );

  return {
    runners: { open, always },
    address: () => home.address(),
    account: () => home.account(),
    startLink: () => home.startLink(),
  };
}

function loginPathOnce() {
  let asked: Promise<string> | undefined;
  return () => (asked ??= loginPath());
}

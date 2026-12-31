import { join } from "node:path";
import { localDaemonModes } from "@porcelain/contracts";
import { portFor } from "@porcelain/daemon/config";
import { nothing, type OpenDesktop } from "@quintal/desktop/main";
import { z } from "zod";
import { daemonPrograms } from "./daemon-program.ts";
import { localDaemon } from "./local-daemon.ts";
import { keptMode } from "./settings.ts";

export function startThisComputer(desktop: OpenDesktop) {
  const { server, version, appFolder, userFolder, isPackaged, answer, beforeQuit } = desktop;
  const kept = keptMode(join(userFolder, "settings.json"));
  const { PORCELAIN_DATA_DIR, PORCELAIN_PORT } = process.env;
  const programs = daemonPrograms({
    server,
    appFolder,
    version,
    chosenFolder: PORCELAIN_DATA_DIR || (isPackaged ? undefined : join(userFolder, "daemon")),
    port: PORCELAIN_PORT || (isPackaged ? portFor(server) : "0"),
  });
  const local = localDaemon({
    mode: kept.read(),
    keep: kept.keep,
    runners: programs.runners,
    account: programs.account,
    address: programs.address,
  });
  beforeQuit(() => local.quit());
  answer("local-daemon", nothing, () => local.read());
  answer("run-local-daemon", z.enum(localDaemonModes), (mode) => local.run(mode));
  answer("link-computer", nothing, programs.startLink);
}

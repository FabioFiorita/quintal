import type { ThisComputerBridge } from "@porcelain/contracts";
import { ask, exposeDesktop } from "@quintal/desktop/preload";

const porcelainComputer: ThisComputerBridge = {
  localDaemon: ask("local-daemon"),
  runLocalDaemon: ask("run-local-daemon"),
  linkComputer: ask("link-computer"),
};
exposeDesktop({ porcelainComputer });

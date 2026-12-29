import { desktopLauncher } from "../../../../tooling/verify/desktop-launcher.ts";
import { desktopDirectory } from "../scripts/build.ts";

export const { ensureElectron, launchDesktop, handOverLink, sandboxMode, testSetup } =
  desktopLauncher(desktopDirectory, { PORCELAIN_DATA_DIR: "", PORCELAIN_PORT: "" });

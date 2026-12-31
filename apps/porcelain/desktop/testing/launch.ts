import { desktopLauncher } from "../../../../tooling/verify/desktop-launcher.ts";
import { porcelainDesktop } from "../project.ts";

export const { ensureElectron, launchDesktop, handOverLink, sandboxMode, testSetup } =
  desktopLauncher(porcelainDesktop, { PORCELAIN_DATA_DIR: "", PORCELAIN_PORT: "" });

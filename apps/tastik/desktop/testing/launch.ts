import { desktopLauncher } from "../../../../tooling/verify/desktop-launcher.ts";
import { desktopDirectory } from "../scripts/build.ts";

export const { ensureElectron, newProfile, launchDesktop, handOverLink, sandboxMode, testSetup } =
  desktopLauncher(desktopDirectory);

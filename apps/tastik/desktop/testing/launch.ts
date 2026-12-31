import { desktopLauncher } from "../../../../tooling/verify/desktop-launcher.ts";
import { tastikDesktop } from "../project.ts";

export const { ensureElectron, newProfile, launchDesktop, handOverLink, sandboxMode, testSetup } =
  desktopLauncher(tastikDesktop);

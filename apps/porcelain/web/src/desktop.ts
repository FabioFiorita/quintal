import type { DesktopBridge, TitleBar } from "@porcelain/contracts";

declare global {
  interface Window {
    porcelainDesktop?: DesktopBridge;
    porcelainTitleBar?: TitleBar;
  }
}

export const desktop = window.porcelainDesktop;

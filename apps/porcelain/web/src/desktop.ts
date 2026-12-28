import type { DesktopBridge } from "@porcelain/contracts";

declare global {
  interface Window {
    porcelainDesktop?: DesktopBridge;
  }
}

export const desktop = window.porcelainDesktop;

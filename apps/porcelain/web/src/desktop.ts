import type { ThisComputerBridge } from "@porcelain/contracts";

declare global {
  interface Window {
    porcelainComputer?: ThisComputerBridge;
  }
}

export const thisComputer = window.porcelainComputer;

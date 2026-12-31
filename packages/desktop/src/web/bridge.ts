import type { SessionStore } from "@quintal/auth/client";
import type { BrowserSignIn } from "@quintal/auth/contracts";
import type { DesktopAppUpdates } from "../contracts/updates.ts";
import type { WindowFacts } from "../contracts/window-facts.ts";

export interface DesktopBridge extends Pick<WindowFacts, "titleBar" | "server"> {
  readonly session: SessionStore;
  readonly signIn: BrowserSignIn;
  readonly updates: DesktopAppUpdates;
  readonly onOpen: (listener: (path: string) => void) => void;
}

declare global {
  interface Window {
    desktopApp?: DesktopBridge;
  }
}

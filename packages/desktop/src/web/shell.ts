import { appVersionGate } from "@quintal/api/client";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import "./bridge.ts";
import { appUpdateStore } from "./store.ts";
export function desktopShell(version: string) {
  const bridge = window.desktopApp;
  document.documentElement.classList.toggle("titlebar-inset", bridge?.titleBar === "inset");
  if (!bridge) return undefined;
  const { server, session, signIn, updates, onOpen } = bridge;
  const gate = appVersionGate(version, { open: accountRecoveryPaths });
  return {
    server,
    reach: { session, fetch: gate.fetch },
    signInInBrowser: signIn,
    appUpdates: appUpdateStore(updates),
    updateRequired: {
      gate,
      openInBrowser: (url: string) => void window.open(url, "_blank", "noopener"),
    },
    onOpen,
  };
}

export type DesktopShell = NonNullable<ReturnType<typeof desktopShell>>;

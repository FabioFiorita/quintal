import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import type { SessionStore } from "@quintal/auth/client";
import type { BrowserSignIn } from "@quintal/auth/web";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import appVersion from "@tastik/contracts/app-version.json";
import { createTastikClient, type TastikClient } from "@tastik/client";
import type { DesktopAppUpdates } from "@tastik/contracts/desktop";

declare global {
  interface Window {
    tastikDesktop?: {
      titleBar?: "inset" | "system";
      session: SessionStore;
      signIn: BrowserSignIn;
      updates: DesktopAppUpdates;
      onOpen: (listener: (path: string) => void) => void;
    };
  }
}

export async function startClient(): Promise<{
  client: TastikClient;
  subscribe?: () => unknown;
  checkout?: string;
  versionGate?: AppVersionGate;
}> {
  const desktop = window.tastikDesktop;
  const server = import.meta.env.VITE_TASTIK_API ?? window.location.origin;
  const versionGate = desktop && appVersionGate(appVersion.version, { open: accountRecoveryPaths });
  const shell = desktop && { checkout: new URL("/app/subscribe", server).href, versionGate };
  const connect = (reach: { fetch?: typeof fetch; session?: SessionStore }) =>
    createTastikClient(server, { newId: () => crypto.randomUUID(), ...reach });
  const reach = {
    fetch: versionGate?.fetch ?? ((input, init) => fetch(input, init)),
    session: desktop?.session,
  } satisfies Parameters<typeof connect>[0];
  if (import.meta.env.DEV || import.meta.env.VITE_TASTIK_SAMPLES) {
    const { openSampleData } = await import("./development.ts");
    const client = await openSampleData(server, reach, connect);
    return { client, subscribe: client.subscribe, ...shell };
  }
  return { client: connect(reach), ...shell };
}

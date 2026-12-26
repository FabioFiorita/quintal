import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import type { SessionStore } from "@quintal/auth/client";
import type { BrowserSignIn } from "@quintal/auth/web";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import appVersion from "@tastik/contracts/app-version.json";
import type { AccountEmailKind } from "@quintal/auth/client/local";
import { createTastikClient, type TastikClient } from "@tastik/client";
import type { DesktopAppUpdates } from "@tastik/contracts/desktop";

declare global {
  interface Window {
    __tastikLastEmail?: (email: string, kind: AccountEmailKind) => string | undefined;
    __tastikConfirmEmail?: (email: string) => Promise<void>;
    __tastikAi?: (...answers: unknown[]) => void;
    tastikDesktop?: {
      titleBar?: "inset" | "system";
      session: SessionStore;
      signIn?: BrowserSignIn;
      updates: DesktopAppUpdates;
      onOpen: (listener: (path: string) => void) => void;
    };
  }
}

export async function startClient(): Promise<{
  client: TastikClient;
  subscribe?: () => void;
  keepsData: boolean;
  checkout?: string;
  versionGate?: AppVersionGate;
}> {
  const api = import.meta.env.VITE_TASTIK_API;
  if (api === "local" || (import.meta.env.DEV && api !== "http")) {
    const { createLocalTastikClient } = await import("@tastik/client/local");
    const start = new URLSearchParams(location.search).get("start");
    const points = start && (await import("./starting-points.ts"));
    const client = createLocalTastikClient({
      lists: points ? points.sampleLists : [],
      userAgent: navigator.userAgent,
      otherDevices: [
        {
          userAgent: "Tastik (iPhone 16; iOS 18.2)",
          lastActiveAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
        },
      ],
    });
    window.__tastikLastEmail = (email, kind) => client.lastEmail(email, kind)?.link;
    window.__tastikConfirmEmail = (email) =>
      client.openLink(client.lastEmail(email, "verify_email")?.link ?? "");
    window.__tastikAi = (...answers) => client.ai.answer(...answers);
    if (points) await points.openStartingPoint(client, start);
    return { client, subscribe: client.subscribe, keepsData: false };
  }
  const desktop = window.tastikDesktop;
  if (desktop) {
    const server = api ?? window.location.origin;
    const versionGate = appVersionGate(appVersion.version, { open: accountRecoveryPaths });
    return {
      checkout: new URL("/app/subscribe", server).href,
      client: createTastikClient(server, {
        session: desktop.session,
        newId: () => crypto.randomUUID(),
        fetch: versionGate.fetch,
      }),
      keepsData: true,
      versionGate,
    };
  }
  return {
    client: createTastikClient(window.location.origin, { newId: () => crypto.randomUUID() }),
    keepsData: true,
  };
}

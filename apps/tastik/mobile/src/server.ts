import type { SessionStore } from "@quintal/auth/client";
import { startPhoneClient } from "@quintal/auth/mobile/start-client";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import appVersion from "@tastik/contracts/app-version.json";
import { appleAppIds } from "@tastik/contracts";
import { createTastikClient, type TastikClient } from "@tastik/client";
import { appleSharedSession } from "@quintal/apple/mobile";
import appGroup from "../app-group.json";
import { createExpoFileTransport } from "./integrations/files/expo.ts";
import { sessionKey } from "./session-key.ts";

const sessionStore: SessionStore = appleSharedSession({
  key: sessionKey,
  appGroup: appGroup.id,
  appId: appleAppIds[0],
});

export function startClient(language: string) {
  return startPhoneClient<TastikClient>({
    name: "Tastik",
    server: process.env.EXPO_PUBLIC_TASTIK_SERVER,
    version: appVersion.version,
    recoveryPaths: accountRecoveryPaths,
    connect: (server, phone) =>
      createTastikClient(server, {
        ...phone,
        files: createExpoFileTransport(),
        session: sessionStore,
        language,
      }),
    development: __DEV__
      ? () => (require("./development.ts") as typeof import("./development.ts")).developmentClient()
      : undefined,
  });
}

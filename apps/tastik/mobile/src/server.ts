import { Platform } from "react-native";
import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import { phoneUserAgent, type SessionStore } from "@quintal/auth/client";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import appVersion from "@tastik/contracts/app-version.json";
import { appleAppIds } from "@tastik/contracts";
import { createTastikClient, type TastikClient } from "@tastik/client";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { appleSharedSession } from "@quintal/apple/mobile";
import appGroup from "../app-group.json";
import { createExpoFileTransport } from "./integrations/files/expo.ts";
import { sessionKey } from "./session-key.ts";

const sessionStore: SessionStore = appleSharedSession({
  key: sessionKey,
  appGroup: appGroup.id,
  appId: appleAppIds[0],
});

export function startClient(language: string): {
  client: TastikClient;
  server: string | null;
  keepsData: boolean;
  versionGate?: AppVersionGate;
} {
  const server = process.env.EXPO_PUBLIC_TASTIK_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return { client: development.developmentClient(), server: null, keepsData: false };
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_TASTIK_SERVER when building the Tastik app for release.");
  }
  const versionGate = appVersionGate(appVersion.version, { open: accountRecoveryPaths });
  return {
    client: createTastikClient(server, {
      fetch: versionGate.fetch,
      files: createExpoFileTransport(),
      session: sessionStore,
      appOrigin: createURL(""),
      userAgent: phoneUserAgent("Tastik", Platform),
      language,
      newId: randomUUID,
    }),
    server,
    keepsData: true,
    versionGate,
  };
}

import { Platform } from "react-native";
import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import { phoneUserAgent, type SessionStore } from "@quintal/auth/client";
import { accountRecoveryPaths } from "@quintal/auth/contracts";
import appVersion from "@tastik/contracts/app-version.json";
import { createTastikClient, type TastikClient } from "@tastik/client";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";
import { createExpoFileTransport } from "./integrations/files/expo.ts";

const sessionKey = "tastik.session";

export const secureSessionStore: SessionStore = {
  get: () => getItemAsync(sessionKey),
  set: (token) => (token ? setItemAsync(sessionKey, token) : deleteItemAsync(sessionKey)),
};

export function startClient(language: string): {
  client: TastikClient;
  keepsData: boolean;
  versionGate?: AppVersionGate;
} {
  const server = process.env.EXPO_PUBLIC_TASTIK_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return { client: development.developmentClient(), keepsData: false };
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_TASTIK_SERVER when building the Tastik app for release.");
  }
  const versionGate = appVersionGate(appVersion.version, { open: accountRecoveryPaths });
  return {
    client: createTastikClient(server, {
      fetch: versionGate.fetch,
      files: createExpoFileTransport(),
      session: secureSessionStore,
      appOrigin: createURL(""),
      userAgent: phoneUserAgent("Tastik", Platform),
      language,
      newId: randomUUID,
    }),
    keepsData: true,
    versionGate,
  };
}

import type { SessionStore } from "@quintal/auth/client";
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

export function startClient(): { client: TastikClient; keepsData: boolean } {
  const server = process.env.EXPO_PUBLIC_TASTIK_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return { client: development.developmentClient(), keepsData: false };
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_TASTIK_SERVER when building the Tastik app for release.");
  }
  return {
    client: createTastikClient(server, {
      files: createExpoFileTransport(),
      session: secureSessionStore,
      appOrigin: createURL(""),
      newId: randomUUID,
    }),
    keepsData: true,
  };
}

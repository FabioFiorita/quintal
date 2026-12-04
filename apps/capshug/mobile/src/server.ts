import type { SessionStore } from "@quintal/auth/client";
import { createCapshugClient, type CapshugClient } from "@capshug/client";
import { createURL } from "expo-linking";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";

const sessionKey = "capshug.session";

const secureSessionStore: SessionStore = {
  get: () => getItemAsync(sessionKey),
  set: (token) => (token ? setItemAsync(sessionKey, token) : deleteItemAsync(sessionKey)),
};

export function startClient(): CapshugClient {
  const server = process.env.EXPO_PUBLIC_CAPSHUG_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return development.developmentClient();
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_CAPSHUG_SERVER when building the Capshug app for release.");
  }
  return createCapshugClient(server, { session: secureSessionStore, appOrigin: createURL("") });
}

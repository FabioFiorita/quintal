import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import type { SessionStore } from "@quintal/auth/client";
import appVersion from "@capshug/contracts/app-version.json";
import { capshugRecoveryPaths } from "@capshug/contracts";
import { createCapshugClient, type CapshugClient } from "@capshug/client";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { getCalendars } from "expo-localization";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";

const sessionKey = "capshug.session";

const secureSessionStore: SessionStore = {
  get: () => getItemAsync(sessionKey),
  set: (token) => (token ? setItemAsync(sessionKey, token) : deleteItemAsync(sessionKey)),
};

export function deviceTimeZone() {
  const timeZone = getCalendars()[0]?.timeZone;
  if (!timeZone) {
    throw new Error(
      "The phone didn't report its time zone, so Capshug can't place doses on its clock.",
    );
  }
  return timeZone;
}

export function startClient(): {
  client: CapshugClient;
  keepsData: boolean;
  versionGate?: AppVersionGate;
} {
  const server = process.env.EXPO_PUBLIC_CAPSHUG_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return { client: development.developmentClient(), keepsData: false };
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_CAPSHUG_SERVER when building the Capshug app for release.");
  }
  const versionGate = appVersionGate(appVersion.version, { open: capshugRecoveryPaths });
  return {
    client: createCapshugClient(server, {
      fetch: versionGate.fetch,
      session: secureSessionStore,
      appOrigin: createURL(""),
      newId: randomUUID,
      timeZone: deviceTimeZone,
    }),
    keepsData: true,
    versionGate,
  };
}

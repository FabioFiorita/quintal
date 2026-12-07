import type { SessionStore } from "@quintal/auth/client";
import { createCapshugClient, type CapshugClient } from "@capshug/client";
import { appleAppIds } from "@capshug/contracts";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { appleSharedSession } from "@quintal/apple/mobile";
import { getCalendars } from "expo-localization";
import appGroup from "../app-group.json" with { type: "json" };
import { sessionKey } from "./session-key.ts";

const sessionStore: SessionStore = appleSharedSession({
  key: sessionKey,
  appGroup: appGroup.id,
  appId: appleAppIds[0],
});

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
  server: string | null;
  keepsData: boolean;
} {
  const server = process.env.EXPO_PUBLIC_CAPSHUG_SERVER?.trim();
  if (__DEV__ && !server) {
    const development = require("./development.ts") as typeof import("./development.ts");
    return { client: development.developmentClient(), server: null, keepsData: false };
  }
  if (!server) {
    throw new Error("Set EXPO_PUBLIC_CAPSHUG_SERVER when building the Capshug app for release.");
  }
  return {
    client: createCapshugClient(server, {
      session: sessionStore,
      appOrigin: createURL(""),
      newId: randomUUID,
      timeZone: deviceTimeZone,
    }),
    server,
    keepsData: true,
  };
}

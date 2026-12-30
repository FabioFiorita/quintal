import type { SessionStore } from "@quintal/auth/client";
import type { PhoneServer } from "@quintal/auth/mobile/start-client";
import appVersion from "@capshug/contracts/app-version.json";
import { openToOldVersions } from "@capshug/contracts";
import { createCapshugClient, type CapshugClient } from "@capshug/client";
import { appleSharedSession } from "@quintal/apple/mobile";
import { getCalendars } from "expo-localization";
import { appleTeamId, appGroup, bundleId } from "../identity.ts";
import type { Integrations } from "./integrations/startup.ts";
import { sessionKey } from "./session-key.ts";

const sessionStore: SessionStore = appleSharedSession({
  key: sessionKey,
  appGroup,
  appId: `${appleTeamId}.${bundleId}`,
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

export const server: PhoneServer<CapshugClient, Pick<Integrations, "notifications">> = {
  address: process.env.EXPO_PUBLIC_CAPSHUG_SERVER,
  version: appVersion.version,
  openToOldVersions,
  session: sessionStore,
  connect: (address, phone, { notifications }) =>
    createCapshugClient(address, {
      ...phone,
      deviceId: () => notifications.deviceId(),
      timeZone: deviceTimeZone,
    }),
  development: __DEV__
    ? (language, session) =>
        (require("./development.ts") as typeof import("./development.ts")).developmentServer(
          language,
          session,
        )
    : undefined,
};

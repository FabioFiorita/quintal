import type { SessionStore } from "@quintal/auth/client";
import { startPhoneClient } from "@quintal/auth/mobile/start-client";
import appVersion from "@capshug/contracts/app-version.json";
import { openToOldVersions } from "@capshug/contracts";
import { createCapshugClient, type CapshugClient } from "@capshug/client";
import { appleSharedSession } from "@quintal/apple/mobile";
import { getCalendars } from "expo-localization";
import { appleTeamId, appGroup, bundleId } from "../identity.ts";
import type { Notifications } from "./integrations/notifications/notifications.ts";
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

export function startClient(
  language: string,
  { notifications }: { notifications: Pick<Notifications, "deviceId"> },
) {
  return startPhoneClient<CapshugClient>({
    name: "Capshug",
    server: process.env.EXPO_PUBLIC_CAPSHUG_SERVER,
    version: appVersion.version,
    openToOldVersions,
    connect: (server, phone) =>
      createCapshugClient(server, {
        ...phone,
        session: sessionStore,
        deviceId: () => notifications.deviceId(),
        language,
        timeZone: deviceTimeZone,
      }),
    development: __DEV__
      ? () =>
          (require("./development.ts") as typeof import("./development.ts")).developmentClient(
            language,
          )
      : undefined,
  });
}

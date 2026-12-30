import type { SessionStore } from "@quintal/auth/client";
import type { PhoneServer } from "@quintal/auth/mobile/start-client";
import appVersion from "@tastik/contracts/app-version.json";
import { appleAppIds } from "@tastik/contracts";
import { createTastikClient, type TastikClient } from "@tastik/client";
import { appleSharedSession } from "@quintal/apple/mobile";
import { appGroup } from "../identity.json";
import { createExpoFileTransport } from "./integrations/files/expo.ts";
import { sessionKey } from "./session-key.ts";

const sessionStore: SessionStore = appleSharedSession({
  key: sessionKey,
  appGroup,
  appId: appleAppIds[0],
});

export const server: PhoneServer<TastikClient> = {
  address: process.env.EXPO_PUBLIC_TASTIK_SERVER,
  version: appVersion.version,
  openToOldVersions: [],
  session: sessionStore,
  connect: (address, phone) =>
    createTastikClient(address, {
      ...phone,
      files: createExpoFileTransport(),
    }),
  development: __DEV__
    ? (language, session) =>
        (require("./development.ts") as typeof import("./development.ts")).developmentServer(
          language,
          session,
        )
    : undefined,
};

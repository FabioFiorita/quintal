import { createPorcelainClient, type PorcelainClient } from "@porcelain/client";
import { accountServers } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json";
import { phoneSession } from "@quintal/auth/mobile/phone-session";
import type { PhoneServer } from "@quintal/auth/mobile/start-client";
import { sessionKey } from "./session-key.ts";

export const server: PhoneServer<PorcelainClient> = {
  address: process.env.EXPO_PUBLIC_PORCELAIN_SERVER ?? accountServers.development,
  version: appVersion.version,
  openToOldVersions: [],
  session: phoneSession(sessionKey),
  connect: createPorcelainClient,
};

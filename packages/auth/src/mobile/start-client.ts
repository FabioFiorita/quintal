import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { Platform } from "react-native";
import { phoneUserAgent } from "../client/phone-user-agent.ts";
import { accountRecoveryPaths } from "../contracts/schemas.ts";

export interface PhoneConnection {
  readonly fetch: AppVersionGate["fetch"];
  readonly appOrigin: string;
  readonly userAgent: string;
  readonly newId: () => string;
}

export interface StartPhoneClientOptions<Client> {
  readonly name: string;
  readonly server: string | undefined;
  readonly version: string;
  readonly openToOldVersions: readonly string[];
  readonly connect: (server: string, phone: PhoneConnection) => Client;
  readonly development?: (() => Client) | undefined;
}

export interface StartedPhoneClient<Client> {
  readonly client: Client;
  readonly server: string | null;
  readonly keepsData: boolean;
  readonly versionGate?: AppVersionGate;
}

export function startPhoneClient<Client>({
  name,
  server,
  version,
  openToOldVersions,
  connect,
  development,
}: StartPhoneClientOptions<Client>): StartedPhoneClient<Client> {
  const address = server?.trim();
  if (!address) {
    if (development) return { client: development(), server: null, keepsData: false };
    throw new Error(
      `Set EXPO_PUBLIC_${name.toUpperCase()}_SERVER when building the ${name} app for release.`,
    );
  }
  const versionGate = appVersionGate(version, {
    open: [...accountRecoveryPaths, ...openToOldVersions],
  });
  return {
    client: connect(address, {
      fetch: versionGate.fetch,
      appOrigin: createURL(""),
      userAgent: phoneUserAgent(name, Platform),
      newId: randomUUID,
    }),
    server: address,
    keepsData: true,
    versionGate,
  };
}

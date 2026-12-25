import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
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
  readonly language: Locale;
}

export interface PhoneServer<Client, Integrations = unknown> {
  readonly address: string | undefined;
  readonly version: string;
  readonly openToOldVersions: readonly string[];
  readonly connect: (address: string, phone: PhoneConnection, integrations: Integrations) => Client;
  readonly development: ((language: Locale) => Client) | undefined;
}

export interface StartedPhoneClient<Client> {
  readonly client: Client;
  readonly server: string | null;
  readonly keepsData: boolean;
  readonly versionGate?: AppVersionGate;
}

export function startPhoneClient<Client, Integrations>(
  name: string,
  language: Locale,
  server: PhoneServer<Client, Integrations>,
  integrations: Integrations,
): StartedPhoneClient<Client> {
  const address = server.address?.trim();
  if (!address) {
    if (server.development) {
      return { client: server.development(language), server: null, keepsData: false };
    }
    throw new Error(
      `Set EXPO_PUBLIC_${name.toUpperCase()}_SERVER when building the ${name} app for release.`,
    );
  }
  const versionGate = appVersionGate(server.version, {
    open: [...accountRecoveryPaths, ...server.openToOldVersions],
  });
  const phone = {
    fetch: versionGate.fetch,
    appOrigin: createURL(""),
    userAgent: phoneUserAgent(name, Platform),
    newId: randomUUID,
    language,
  };
  return {
    client: server.connect(address, phone, integrations),
    server: address,
    keepsData: true,
    versionGate,
  };
}

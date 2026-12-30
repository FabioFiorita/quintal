import { appVersionGate, type AppVersionGate } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
import { randomUUID } from "expo-crypto";
import { createURL } from "expo-linking";
import { Platform } from "react-native";
import type { SessionStore } from "../client/session-store.ts";
import { phoneUserAgent } from "../client/phone-user-agent.ts";
import { accountRecoveryPaths } from "../contracts/schemas.ts";

export interface PhoneConnection {
  readonly fetch: AppVersionGate["fetch"];
  readonly session: SessionStore;
  readonly appOrigin: string;
  readonly userAgent: string;
  readonly newId: () => string;
  readonly language: Locale;
}

type PhoneReach = Pick<PhoneConnection, "fetch" | "session">;

export interface DevelopmentServer<Client> {
  readonly address: string;
  readonly client: (connect: (reach: PhoneReach) => Client) => Client;
}

export interface PhoneServer<Client, Integrations = unknown> {
  readonly address: string | undefined;
  readonly version: string;
  readonly openToOldVersions: readonly string[];
  readonly session: SessionStore;
  readonly connect: (address: string, phone: PhoneConnection, integrations: Integrations) => Client;
  readonly development?:
    | ((language: Locale, session: SessionStore) => DevelopmentServer<Client>)
    | undefined;
  readonly developmentClient?: (() => Client) | undefined;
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
  const given = server.address?.trim();
  if (!given && server.developmentClient) {
    return { client: server.developmentClient(), server: null, keepsData: false };
  }
  const development = given ? undefined : server.development?.(language, server.session);
  const address = given || development?.address;
  if (!address) {
    throw new Error(
      `Set EXPO_PUBLIC_${name.toUpperCase()}_SERVER when building the ${name} app for release.`,
    );
  }
  const versionGate = appVersionGate(server.version, {
    open: [...accountRecoveryPaths, ...server.openToOldVersions],
  });
  const phone = {
    appOrigin: createURL(""),
    userAgent: phoneUserAgent(name, Platform),
    newId: randomUUID,
    language,
  };
  const connect = (reach: PhoneReach) =>
    server.connect(address, { ...phone, ...reach }, integrations);
  const reach = { fetch: versionGate.fetch, session: server.session };
  return {
    client: development ? development.client(connect) : connect(reach),
    server: address,
    keepsData: true,
    versionGate,
  };
}

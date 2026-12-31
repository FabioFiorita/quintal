import AsyncStorage from "@react-native-async-storage/async-storage";
import type { StartingPoints } from "@quintal/api/client/local";
import { sandboxOnPhone } from "@quintal/api/sandbox/phone";
import { phoneUserAgent, type SessionStore } from "@quintal/auth/client";
import type { DevelopmentServer, PhoneConnection } from "@quintal/auth/mobile/start-client";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import {
  developmentNativeSignIn,
  type LocalNativeSignInOptions,
} from "@quintal/auth/native-sign-in/local";
import type { Reach } from "@quintal/auth/sandbox/client";
import type { Locale } from "@quintal/i18n/locales";
import type { EventSchemas } from "@quintal/integrations/analytics";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { keepReportingOnDevice } from "@quintal/integrations/mobile/kept-on-device";
import { reloadAppAsync } from "expo";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { createStartingPoints } from "./starting-points.tsx";

export interface LocalAppClient {
  idToken: NonNullable<LocalNativeSignInOptions["sign"]>;
}

export function developmentIntegrations<Schemas extends EventSchemas, Setup>({
  product: { name, prefix },
  eventSchemas,
  nativeSignIn,
  points,
  prepare,
  startOver = () => AsyncStorage.clear(),
}: {
  product: { readonly name: string; readonly prefix: string };
  eventSchemas: Schemas;
  nativeSignIn: NativeSignIn;
  points: StartingPoints<Setup>;
  prepare: (refresh: () => Promise<void>) => Promise<Setup>;
  startOver?: () => Promise<void>;
}) {
  const log = (kind: string, entry: unknown) =>
    console.info(`${name.toUpperCase()}_${kind} ${JSON.stringify(entry)}`);
  return {
    ...keepReportingOnDevice({ name, key: undefined, eventSchemas, log }),
    haptics: createLocalHaptics((event) => log("HAPTICS", { event })).haptics,
    nativeSignIn,
    startingPoints: createStartingPoints({
      points,
      prepare,
      startOver,
      storage: AsyncStorage,
      prefix,
    }),
  };
}

export function developmentApp<Schemas extends EventSchemas, Client extends LocalAppClient, Setup>({
  product,
  eventSchemas,
  startingPoints,
}: {
  product: { readonly name: string; readonly prefix: string };
  eventSchemas: Schemas;
  startingPoints: StartingPoints<Setup>;
}) {
  let client: Client | undefined;
  let startOver: (() => Promise<void>) | undefined;

  return {
    client: () => client,
    server: <Plain>(
      session: SessionStore,
      about: { language: Locale; timeZone?: string },
      withControls: (options: {
        host: string;
        fetch: PhoneConnection["fetch"];
        session: SessionStore;
        connect: (reach: Reach) => Plain;
      }) => Client & Plain,
    ): DevelopmentServer<Plain> => {
      const address = `http://${Constants.expoConfig?.hostUri}`;
      const sandbox = sandboxOnPhone({
        host: address,
        about: { ...about, userAgent: phoneUserAgent(product.name, Platform) },
        storage: AsyncStorage,
        session,
        restart: () => reloadAppAsync("New sample data"),
      });
      startOver = sandbox.startOver;
      return {
        address,
        client(connect) {
          const connected = withControls({
            host: address,
            fetch: sandbox.fetch,
            session: sandbox.session,
            connect: (reach) => connect({ session: sandbox.session, ...reach }),
          });
          client = connected;
          return connected;
        },
      };
    },
    integrations(
      nativeSignIn: NativeSignIn,
      prepare: (client: Client, refresh: () => Promise<void>) => Promise<Setup>,
      server: string | undefined,
    ) {
      return developmentIntegrations({
        product,
        eventSchemas,
        nativeSignIn: developmentNativeSignIn(nativeSignIn, {
          platform: Platform.OS,
          server: server?.trim(),
          sign: (...identity) => {
            if (!client) throw new Error("The sample server isn't ready.");
            return client.idToken(...identity);
          },
        }),
        points: startingPoints,
        prepare: async (refresh) => {
          if (!client) throw new Error("Starting points need the local data, not a server.");
          return prepare(client, refresh);
        },
        startOver: async () => startOver?.(),
      });
    },
  };
}

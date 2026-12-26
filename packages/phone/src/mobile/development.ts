import type { AiChoiceOnDevice, AiChoices } from "@quintal/ai/client";
import type { DeviceStorage } from "@quintal/api/client";
import type { StartingPoints } from "@quintal/api/client/local";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { developmentNativeSignIn } from "@quintal/auth/native-sign-in/local";
import type { ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import {
  createDevelopmentOldAppData,
  fromThisPhone,
  type OldAppFixture,
} from "@quintal/import/device/local";
import { createImportDevTools } from "@quintal/import/mobile/dev-tools";
import type { Locale } from "@quintal/i18n/locales";
import type { EventSchemas } from "@quintal/integrations/analytics";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { keepReportingOnDevice } from "@quintal/integrations/mobile/kept-on-device";
import { createLocalSpeech } from "@quintal/integrations/speech/local";
import type { ProductClient } from "@quintal/subscriptions/client";
import {
  createDevTools,
  type DevAccountState,
  type LocalAccount,
} from "@quintal/subscriptions/mobile/dev-tools";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { Platform } from "react-native";
import { createStartingPoints } from "./starting-points.tsx";

type LocalClient = ProductClient & Pick<LocalAccount, "subscribe" | "lapse">;

interface Product {
  readonly name: string;
  readonly prefix: string;
  readonly useSession: () => {
    readonly data?: { readonly account: { readonly id: string } } | null | undefined;
  };
  readonly useSubscription: () => { readonly data?: DevAccountState["subscription"] };
  readonly useSubscriptionManagement: () => { readonly data?: DevAccountState["management"] };
}

export interface PhoneSetup<Client, FirstRun, OldPhone extends string> {
  readonly client: Client;
  readonly firstRun: FirstRun;
  readonly ai: AiChoiceOnDevice;
  readonly signOut: () => Promise<void>;
  readonly holdOldPurchase: () => Promise<void>;
  readonly keepOldApp: (phone: OldPhone) => Promise<void>;
}

export type DevelopmentPhone<Schemas extends EventSchemas, FirstRun> = Pick<
  ReturnType<typeof developmentPhone<Schemas, FirstRun, LocalClient, string>>,
  "purchases" | "subscribe" | "integrations"
>;

export function developmentPhone<
  Schemas extends EventSchemas,
  FirstRun,
  Client extends LocalClient,
  OldPhone extends string,
>({
  product,
  eventSchemas,
  pricing,
  dictation,
  oldPhones,
  oldPhoneLabels,
  failNextImport,
  useCount,
  deleteEverything,
  forgetFirstRun,
  startingPoints,
}: {
  product: Product;
  eventSchemas: Schemas;
  pricing: (locale: Locale) => Parameters<typeof createLocalPurchases>[0]["prices"];
  dictation: string;
  oldPhones: Readonly<Record<OldPhone, OldAppFixture>>;
  oldPhoneLabels: Readonly<Record<OldPhone, string>>;
  failNextImport: (client: Client, error: Error) => void;
  useCount: () => number | undefined;
  deleteEverything: (client: Client) => Promise<void>;
  forgetFirstRun: (firstRun: FirstRun) => Promise<unknown>;
  startingPoints: StartingPoints<PhoneSetup<Client, FirstRun, OldPhone>>;
}) {
  const { name, prefix } = product;
  const tag = name.toUpperCase();
  let client: Client | undefined;
  let samplesReady: Promise<unknown> = Promise.resolve();
  let store: ReturnType<typeof createLocalPurchases> | undefined;
  const subscribe = () => client?.subscribe();

  async function holdOldPurchase() {
    if (!(await client?.session())) return;
    store?.storeHoldsPurchase();
    client?.lapse();
  }

  function useAccountState() {
    return {
      subscription: product.useSubscription().data,
      management: product.useSubscriptionManagement().data,
      count: useCount(),
    };
  }

  return {
    use<Next extends Client>(next: Next, samples: Promise<unknown> = Promise.resolve()) {
      client = next;
      samplesReady = samples;
      return next;
    },
    subscribe,
    purchases(locale: Locale) {
      store = createLocalPurchases({ prices: pricing(locale), onBought: subscribe });
      return store.purchases;
    },
    integrations(
      phone: FirstRun & {
        oldAppData: OldAppData;
        importDevice: ImportOnDevice;
        nativeSignIn: NativeSignIn;
        aiChoice: AiChoices;
      },
      storage: DeviceStorage,
      server: string | undefined,
    ) {
      const oldAppData = createDevelopmentOldAppData({
        phone: phone.oldAppData,
        fixtures: oldPhones,
        storage,
        key: `${prefix}.development.old-app`,
      });

      async function prepare(refresh: () => Promise<void>) {
        const local = client;
        if (!local) throw new Error("Starting points need the local data, not a server.");
        await samplesReady;
        const accountId = (await local.session())?.account.id;
        const ai = phone.aiChoice(accountId);
        await Promise.all([
          forgetFirstRun(phone),
          oldAppData.choose(fromThisPhone),
          accountId && phone.importDevice.forget(accountId),
          ai.allow(),
        ]);
        return {
          client: local,
          firstRun: phone,
          ai,
          async signOut() {
            await local.signOut();
            await refresh();
          },
          holdOldPurchase,
          keepOldApp: (phone: OldPhone) => oldAppData.choose(phone),
        };
      }

      return {
        ...keepReportingOnDevice({
          name,
          key: undefined,
          eventSchemas,
          log: (kind, entry) => console.info(`${tag}_${kind} ${JSON.stringify(entry)}`),
        }),
        haptics: createLocalHaptics((event) =>
          console.info(`${tag}_HAPTICS ${JSON.stringify({ event })}`),
        ).haptics,
        speech: createLocalSpeech({ reply: { transcript: dictation } }).speech,
        nativeSignIn: developmentNativeSignIn(phone.nativeSignIn, {
          platform: Platform.OS,
          server: server?.trim(),
        }),
        oldAppData: oldAppData.data,
        startingPoints: createStartingPoints({ points: startingPoints, prepare, storage, prefix }),
        importDevTools: createImportDevTools({
          oldAppData,
          labels: oldPhoneLabels,
          failNextImport: () =>
            client && failNextImport(client, new TypeError("Network request failed")),
          device: phone.importDevice,
          useAccountId: () => product.useSession().data?.account.id,
        }),
        devTools: createDevTools({
          useAccountState,
          account: () => {
            const local = client;
            return (
              local && {
                subscribe: local.subscribe,
                lapse: local.lapse,
                forgetOnboarding: async () => {
                  await forgetFirstRun(phone);
                },
                holdOldPurchase,
                deleteEverything: () => deleteEverything(local),
              }
            );
          },
        }),
      };
    },
  };
}

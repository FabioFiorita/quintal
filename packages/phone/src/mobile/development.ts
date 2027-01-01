import type { AiChoiceOnDevice, AiChoices } from "@quintal/ai/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { StartingPoints } from "@quintal/api/client/local";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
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
import { createLocalSpeech } from "@quintal/integrations/speech/local";
import type { ProductClient } from "@quintal/subscriptions/client";
import {
  createDevTools,
  type DevAccountState,
  type LocalAccount,
} from "@quintal/subscriptions/mobile/dev-tools";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { developmentApp, type LocalAppClient } from "./app-development.ts";

type LocalClient = ProductClient & Pick<LocalAccount, "subscribe" | "lapse"> & LocalAppClient;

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
  const app = developmentApp<Schemas, Client, PhoneSetup<Client, FirstRun, OldPhone>>({
    product,
    eventSchemas,
    startingPoints,
  });
  let store: ReturnType<typeof createLocalPurchases> | undefined;
  const subscribe = () => app.client()?.subscribe();

  async function holdOldPurchase() {
    if (!(await app.client()?.session())) return;
    store?.storeHoldsPurchase();
    await app.client()?.lapse();
  }

  function useAccountState() {
    return {
      subscription: product.useSubscription().data,
      management: product.useSubscriptionManagement().data,
      count: useCount(),
    };
  }

  return {
    server: app.server,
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
      server: string | undefined,
    ) {
      const oldAppData = createDevelopmentOldAppData({
        phone: phone.oldAppData,
        fixtures: oldPhones,
        storage: AsyncStorage,
        key: `${product.prefix}.development.old-app`,
      });

      async function prepare(local: Client, refresh: () => Promise<void>) {
        const accountId = (await local.session())?.account.id;
        const ai = phone.aiChoice(accountId);
        await Promise.all([
          forgetFirstRun(phone),
          oldAppData.choose(fromThisPhone),
          accountId && phone.importDevice.forget(accountId),
          phone.importDevice.forgetSignedInHere(),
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
        ...app.integrations(phone.nativeSignIn, prepare, server),
        speech: createLocalSpeech({ reply: { transcript: dictation } }).speech,
        oldAppData: oldAppData.data,
        importDevTools: createImportDevTools({
          oldAppData,
          labels: oldPhoneLabels,
          failNextImport: () => {
            const client = app.client();
            if (client) failNextImport(client, new TypeError("Network request failed"));
          },
          device: phone.importDevice,
          useAccountId: () => product.useSession().data?.account.id,
        }),
        devTools: createDevTools({
          useAccountState,
          account: () => {
            const local = app.client();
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

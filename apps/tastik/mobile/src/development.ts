import { Platform } from "react-native";
import { phoneUserAgent } from "@quintal/auth/client";
import { createAnalytics } from "./integrations/analytics/events.ts";
import {
  createLocalErrorReporting,
  errorDetail,
} from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import type { StoreReview } from "@quintal/integrations/review";
import { createLocalStoreReview } from "@quintal/integrations/review/local";
import { createLocalSpeech } from "@quintal/integrations/speech/local";
import type { TastikClient } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import { createLocalTastikClient } from "@tastik/client/local";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { developmentNativeSignIn as pretendWhereMissing } from "@quintal/auth/native-sign-in/local";
import { randomUUID } from "expo-crypto";
import type { ImportOnDevice, ImportStorage } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createDevelopmentOldAppData } from "@quintal/import/device/local";
import { createImportDevTools } from "@quintal/import/mobile/dev-tools";
import { useSession } from "@tastik/client";
import { oldTastikPhones } from "./features/import/fixtures.ts";
import { tastikDevTools } from "./development-tools.ts";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { localPaywallLabels } from "./integrations/purchases/local.ts";
import type { Integrations } from "./integrations/startup.ts";

const developmentDictation = "Oat milk";

let localClient: ReturnType<typeof createLocalTastikClient> | undefined;

export function subscribeLocalClient() {
  localClient?.subscribe();
}

let localPurchases: ReturnType<typeof createLocalPurchases> | undefined;

export function developmentPurchases(locale: Locale) {
  localPurchases = createLocalPurchases({
    labels: localPaywallLabels(locale),
    onBought: subscribeLocalClient,
  });
  return localPurchases.purchases;
}

async function holdOldPurchase() {
  localPurchases?.storeHoldsPurchase();
  localClient?.lapse();
}

export function developmentDevTools(onboarding: OnboardingOnDevice) {
  return tastikDevTools(() => localClient, onboarding, holdOldPurchase);
}

const oldTastikPhoneLabels = {
  everyday: "Tastik 4 lists",
  untidy: "Untidy Tastik 4 lists",
  mixed: "Mixed data",
  unsupported: "No supported lists",
  none: "No old app",
} as const;

export function developmentOldAppData(
  phone: OldAppData,
  importDevice: ImportOnDevice,
  storage: ImportStorage,
) {
  const development = createDevelopmentOldAppData({
    phone,
    fixtures: oldTastikPhones,
    storage,
    key: "tastik.development.old-app",
  });
  return {
    oldAppData: development.data,
    importDevTools: createImportDevTools({
      oldAppData: development,
      labels: oldTastikPhoneLabels,
      failNextImport: () =>
        localClient?.failNext("importV4Data", new TypeError("Network request failed")),
      device: importDevice,
      useAccountId: () => useSession().data?.account.id,
    }),
  };
}

export function developmentIntegrations(): Omit<
  Integrations,
  | "purchases"
  | "files"
  | "onboarding"
  | "starterList"
  | "aiChoice"
  | "reviewPrompt"
  | "nativeSignIn"
  | "oldAppData"
  | "importDevice"
> {
  const { analytics } = createLocalAnalytics(createAnalytics, (entry) =>
    console.info(`TASTIK_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
    console.info(`TASTIK_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  const { haptics } = createLocalHaptics((event) =>
    console.info(`TASTIK_HAPTICS ${JSON.stringify({ event, style: "light" })}`),
  );
  const { speech } = createLocalSpeech({ reply: { transcript: developmentDictation } });
  return { analytics, reporting, haptics, speech, errorDetail };
}

export function developmentStoreReview(): StoreReview {
  const store = createLocalStoreReview();
  return {
    isAvailable: () => store.review.isAvailable(),
    async requestReview() {
      await store.review.requestReview();
      console.info(`TASTIK_REVIEW_REQUESTED ${JSON.stringify({ requests: store.requests() })}`);
    },
  };
}

export function developmentClient(): TastikClient {
  localClient = createLocalTastikClient({
    newId: randomUUID,
    userAgent: phoneUserAgent("Tastik", Platform),
    otherDevices: [
      {
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        lastActiveAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      },
      {
        userAgent: "Tastik (iPad; iOS 18.2)",
        lastActiveAt: new Date(Date.now() - 9 * 86_400_000).toISOString(),
      },
    ],
    deliverEmail: (mail) => console.info(`TASTIK_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
    lists: [
      {
        name: "Lisbon trip",
        icon: "luggage",
        color: "sky",
        kind: "simple",
        items: [
          { name: "Passport", done: true },
          { name: "Light jacket" },
          { name: "Walking shoes" },
          { name: "Charger" },
        ],
      },
      {
        name: "Groceries",
        icon: "cart",
        color: "green",
        kind: "stepper",
        items: [
          { name: "Lemons", count: 3 },
          { name: "Oat milk", count: 2 },
          { name: "Eggs", count: 12, step: 6 },
        ],
      },
      {
        name: "Trip costs",
        icon: "plane",
        color: "amber",
        kind: "calculator",
        items: [
          { name: "Flat, 3 nights", amount: 420 },
          { name: "Train from the airport", amount: 18.5 },
          { name: "Museum refund", amount: -12 },
        ],
      },
      {
        name: "Kitchen",
        icon: "house",
        color: "orange",
        kind: "kanban",
        items: [
          { name: "Order the sink", stage: "doing" },
          { name: "Paint the ceiling" },
          { name: "Measure the window" },
          { name: "Pick the tiles", stage: "done" },
        ],
      },
      {
        name: "Weekend",
        icon: "star",
        color: "violet",
        kind: "multi",
        showTotal: true,
        items: [
          { name: "Book the table", kind: "simple" },
          { name: "Guests", kind: "stepper", count: 4 },
          { name: "Wine", kind: "calculator", amount: 60 },
          { name: "Fix the bike", kind: "kanban", stage: "doing" },
        ],
      },
    ],
  });
  return localClient;
}

export function developmentNativeSignIn(real: NativeSignIn, server?: string): NativeSignIn {
  return pretendWhereMissing(real, { platform: Platform.OS, server });
}

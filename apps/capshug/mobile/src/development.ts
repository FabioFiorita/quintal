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
import { useSession, type CapshugClient, type FirstMedicineOnDevice } from "@capshug/client";
import type { ImportOnDevice, ImportStorage } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createDevelopmentOldAppData } from "@quintal/import/device/local";
import { createImportDevTools } from "@quintal/import/mobile/dev-tools";
import { createLocalCapshugClient, type LocalCapshugClient } from "@capshug/client/local";
import type { Locale } from "@capshug/i18n";
import { randomUUID } from "expo-crypto";
import { sampleBoxPhoto, sampleReadings, sampleSentence } from "./development-drafts.ts";
import { addSampleMedicines } from "./development-medicines.ts";
import { oldCapshugPhones } from "./features/import/fixtures.ts";
import { capshugDevTools } from "./development-tools.ts";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import { createLocalNotifications } from "./integrations/notifications/local.ts";
import { createLocalPhotos } from "./integrations/photo-picker/local.ts";
import type { PaywallProps, Purchases } from "@quintal/subscriptions/mobile";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { createElement } from "react";
import { localPaywallLabels } from "./integrations/purchases/local.ts";
import type { Integrations } from "./integrations/startup.ts";
import { deviceTimeZone } from "./server.ts";

let localClient: LocalCapshugClient | undefined;

export function developmentPurchases(locale: Locale) {
  return createLocalPurchases({
    labels: localPaywallLabels(locale),
    onBought: () => localClient?.subscribe(),
  }).purchases;
}

export function developmentStorePurchases(store: Purchases): Purchases {
  function Paywall(props: PaywallProps) {
    return createElement(store.Paywall, {
      ...props,
      onPurchaseCompleted: (plan) => {
        localClient?.subscribe();
        props.onPurchaseCompleted(plan);
      },
      onRestoreCompleted: () => {
        localClient?.subscribe();
        props.onRestoreCompleted();
      },
    });
  }
  return { logIn: (user) => store.logIn(user), Paywall };
}

export function developmentDevTools(
  onboarding: OnboardingOnDevice,
  firstMedicine: FirstMedicineOnDevice,
) {
  return capshugDevTools(() => localClient, onboarding, firstMedicine);
}

const oldCapshugPhoneLabels = {
  everyday: "Medicines from before (5.0.1)",
  fiveZeroZero: "Medicines from before (5.0.0)",
  untidy: "Untidy medicines from before",
  skippedMove: "Skipped the move to 5.0",
  none: "No old app",
} as const;

export function developmentOldAppData(
  phone: OldAppData,
  importDevice: ImportOnDevice,
  storage: ImportStorage,
) {
  const development = createDevelopmentOldAppData({
    phone,
    fixtures: oldCapshugPhones,
    storage,
    key: "capshug.development.old-app",
  });
  return {
    oldAppData: development.data,
    importDevTools: createImportDevTools({
      oldAppData: development,
      labels: oldCapshugPhoneLabels,
      failNextImport: () =>
        localClient?.failNext("importLegacyData", new TypeError("Network request failed")),
      device: importDevice,
      useAccountId: () => useSession().data?.account.id,
    }),
  };
}

export function developmentIntegrations(): Omit<
  Integrations,
  | "sharing"
  | "purchases"
  | "onboarding"
  | "firstMedicine"
  | "aiChoice"
  | "reviewPrompt"
  | "nativeSignIn"
  | "oldAppData"
  | "importDevice"
> {
  const { analytics } = createLocalAnalytics(createAnalytics, (entry) =>
    console.info(`CAPSHUG_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
    console.info(`CAPSHUG_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  const { speech } = createLocalSpeech({ reply: { transcript: sampleSentence } });
  const photos = createLocalPhotos();
  const samplePhotos = Array.from({ length: 50 }, () => ({ base64: sampleBoxPhoto }));
  photos.willPick("camera", ...samplePhotos);
  photos.willPick("library", ...samplePhotos);
  const { notifications } = createLocalNotifications();
  return { analytics, reporting, speech, photos: photos.photos, notifications, errorDetail };
}

export function developmentStoreReview(): StoreReview {
  const store = createLocalStoreReview();
  return {
    isAvailable: () => store.review.isAvailable(),
    async requestReview() {
      await store.review.requestReview();
      console.info(`CAPSHUG_REVIEW_REQUESTED ${JSON.stringify({ requests: store.requests() })}`);
    },
  };
}

const samplesStartedHoursAgo = 12;

export function developmentClient(): CapshugClient {
  let hoursBack = samplesStartedHoursAgo;
  const client = createLocalCapshugClient({
    newId: randomUUID,
    timeZone: deviceTimeZone,
    now: () => new Date(Date.now() - hoursBack * 3_600_000).toISOString(),
    deliverEmail: (mail) => console.info(`CAPSHUG_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
  });
  localClient = client;
  client.ai.answer(...Array.from({ length: 10 }, () => sampleReadings).flat());
  const listAfterSamples = client.holdNext("listMedicines");
  const dayAfterSamples = client.holdNext("day");
  void addSampleMedicines(client)
    .catch((error: unknown) => console.error("CAPSHUG_SAMPLES", error))
    .finally(() => {
      hoursBack = 0;
      listAfterSamples();
      dayAfterSamples();
    });
  return client;
}

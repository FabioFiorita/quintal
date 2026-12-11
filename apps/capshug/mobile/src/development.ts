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
import { useSession, type CapshugClient, type FirstMedicineOnDevice } from "@capshug/client";
import type { ImportOnDevice, ImportStorage } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createDevelopmentOldAppData } from "@quintal/import/device/local";
import { createImportDevTools } from "@quintal/import/mobile/dev-tools";
import { createLocalCapshugClient, type LocalCapshugClient } from "@capshug/client/local";
import type { Locale } from "@capshug/i18n";
import { randomUUID } from "expo-crypto";
import { sampleBoxPhoto, sampleReadings, sampleSentence } from "./development-drafts.ts";
import { addSampleMedicines, writeSampleChapters } from "./development-medicines.ts";
import { oldCapshugPhones } from "./features/import/fixtures.ts";
import { capshugDevTools } from "./development-tools.ts";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { developmentNativeSignIn as pretendWhereMissing } from "@quintal/auth/native-sign-in/local";
import { createLocalNotifications } from "./integrations/notifications/local.ts";
import type { AlarmClock } from "@quintal/apple";
import { createLocalAlarmClock } from "@quintal/apple/local";
import { createLocalPhotos } from "./integrations/photo-picker/local.ts";
import { createLocalPurchases } from "@quintal/subscriptions/mobile/purchases/local";
import { localPaywallLabels } from "./integrations/purchases/local.ts";
import type { AppleModel } from "@quintal/ai/apple";
import { createLocalAppleModel } from "@quintal/ai/apple/local";
import type { Integrations } from "./integrations/startup.ts";
import { deviceTimeZone } from "./server.ts";

let localClient: LocalCapshugClient | undefined;

export function subscribeLocalClient() {
  localClient?.subscribe();
}

interface DevelopmentStorage {
  getAllKeys(): Promise<readonly string[]>;
  setItem(key: string, value: string): Promise<void>;
}

let localPurchases: ReturnType<typeof createLocalPurchases> | undefined;

export function developmentPurchases(locale: Locale) {
  localPurchases = createLocalPurchases({
    labels: localPaywallLabels(locale),
    onBought: subscribeLocalClient,
  });
  return localPurchases.purchases;
}

async function holdOldPurchase(storage: DevelopmentStorage) {
  localPurchases?.storeHoldsPurchase();
  localClient?.lapse();
  const checked = (await storage.getAllKeys()).filter((key) =>
    key.startsWith("capshug.old-purchase."),
  );
  await Promise.all(
    checked.map((key) => storage.setItem(key, JSON.stringify({ returning: true }))),
  );
}

export function developmentDevTools(
  onboarding: OnboardingOnDevice,
  firstMedicine: FirstMedicineOnDevice,
  storage: DevelopmentStorage,
) {
  return capshugDevTools(
    () => localClient,
    onboarding,
    firstMedicine,
    () => holdOldPurchase(storage),
  );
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

export function developmentIntegrations(
  alarms: AlarmClock,
): Omit<
  Integrations,
  | "sharing"
  | "purchases"
  | "onboarding"
  | "firstMedicine"
  | "aiChoice"
  | "appleModel"
  | "reviewPrompt"
  | "nativeSignIn"
  | "oldAppData"
  | "importDevice"
  | "oldPurchase"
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
  return {
    analytics,
    reporting,
    speech,
    photos: photos.photos,
    notifications,
    alarms: Platform.OS === "ios" ? alarms : createLocalAlarmClock().clock,
    errorDetail,
  };
}

const appleModelStates = ["unavailable", "fails", "no-times"] as const;

export function developmentAppleModel(phone: AppleModel): AppleModel {
  const state = process.env.EXPO_PUBLIC_CAPSHUG_APPLE_MODEL?.trim();
  if (!state) return phone;
  if (!appleModelStates.some((known) => known === state)) {
    throw new Error(
      `Set EXPO_PUBLIC_CAPSHUG_APPLE_MODEL to one of ${appleModelStates.join(", ")}, or leave it unset for the phone's own model.`,
    );
  }
  const withoutTimes = { ...sampleReadings[0]!.medicines[0]!, times: [] };
  const local = createLocalAppleModel({
    available: state !== "unavailable",
    answer: () => ({ medicines: [withoutTimes] }),
  });
  if (state === "fails") local.breakDown();
  console.info(`CAPSHUG_APPLE_MODEL ${state}`);
  return local.model;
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

export function developmentClient(language: string): CapshugClient {
  const clock = { hoursBack: samplesStartedHoursAgo };
  const client = createLocalCapshugClient({
    newId: randomUUID,
    timeZone: deviceTimeZone,
    userAgent: phoneUserAgent("Capshug", Platform),
    otherDevices: [
      {
        userAgent: "Capshug (iPad; iOS 18.2)",
        lastActiveAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      },
    ],
    now: () => new Date(Date.now() - clock.hoursBack * 3_600_000).toISOString(),
    deliverEmail: (mail) => console.info(`CAPSHUG_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
    language: () => language,
  });
  localClient = client;
  client.ai.answer(...Array.from({ length: 10 }, () => sampleReadings).flat());
  const listAfterSamples = client.holdNext("listMedicines");
  const dayAfterSamples = client.holdNext("day");
  void addSampleMedicines(client, clock)
    .then(() => writeSampleChapters(client, language))
    .catch((error: unknown) => console.error("CAPSHUG_SAMPLES", error))
    .finally(() => {
      clock.hoursBack = 0;
      listAfterSamples();
      dayAfterSamples();
    });
  return client;
}

export function developmentNativeSignIn(real: NativeSignIn, server?: string): NativeSignIn {
  return pretendWhereMissing(real, { platform: Platform.OS, server });
}

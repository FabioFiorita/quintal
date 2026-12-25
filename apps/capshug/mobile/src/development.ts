import { Platform } from "react-native";
import { phoneUserAgent } from "@quintal/auth/client";
import { createAnalytics } from "./integrations/analytics/events.ts";
import { createLocalHaptics } from "@quintal/integrations/haptics/local";
import { keepReportingOnDevice } from "@quintal/integrations/mobile/kept-on-device";
import { createLocalSpeech } from "@quintal/integrations/speech/local";
import { useSession, type CapshugClient, type FirstMedicineOnDevice } from "@capshug/client";
import type { DeviceStorage } from "@quintal/api/client";
import type { ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createDevelopmentOldAppData } from "@quintal/import/device/local";
import { createImportDevTools } from "@quintal/import/mobile/dev-tools";
import { createLocalCapshugClient, type LocalCapshugClient } from "@capshug/client/local";
import type { Locale } from "@capshug/i18n";
import { randomUUID } from "expo-crypto";
import {
  sampleBoxPhoto,
  sampleReadings,
  sampleReply,
  sampleSentence,
} from "./development-drafts.ts";
import {
  addSampleMedicines,
  writeSampleChapters,
  writeSampleMonth,
} from "./development-medicines.ts";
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
import { deviceTimeZone } from "./server.ts";

let localClient: LocalCapshugClient | undefined;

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
  const accountId = (await localClient?.session())?.account.id;
  if (!accountId) return;
  localPurchases?.storeHoldsPurchase();
  localClient?.lapse();
}

export function developmentDevTools(
  onboarding: OnboardingOnDevice,
  firstMedicine: FirstMedicineOnDevice,
) {
  return capshugDevTools(() => localClient, onboarding, firstMedicine, holdOldPurchase);
}

const oldCapshugPhoneLabels = {
  everyday: "Medicines from before (5.0.1)",
  fiveZeroZero: "Medicines from before (5.0.0)",
  untidy: "Untidy medicines from before",
  skippedMove: "Skipped the move to 5.0",
  fourOnly: "Updated from 4.x, never opened 5.0",
  none: "No old app",
} as const;

export function developmentOldAppData(
  phone: OldAppData,
  importDevice: ImportOnDevice,
  storage: DeviceStorage,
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

export function developmentIntegrations(alarms: AlarmClock) {
  const { haptics } = createLocalHaptics((event) =>
    console.info(`CAPSHUG_HAPTIC ${JSON.stringify({ event })}`),
  );
  const photos = createLocalPhotos();
  const samplePhotos = Array.from({ length: 50 }, () => ({ base64: sampleBoxPhoto }));
  photos.willPick("camera", ...samplePhotos);
  photos.willPick("library", ...samplePhotos);
  return {
    ...keepReportingOnDevice({
      name: "Capshug",
      key: undefined,
      createAnalytics,
      log: (kind, entry) => console.info(`CAPSHUG_${kind} ${JSON.stringify(entry)}`),
    }),
    haptics,
    speech: createLocalSpeech({ reply: { transcript: sampleSentence } }).speech,
    photos: photos.photos,
    notifications: createLocalNotifications().notifications,
    alarms: Platform.OS === "ios" ? alarms : createLocalAlarmClock().clock,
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
  client.ai.answerMessagesWith(sampleReply);
  const listAfterSamples = client.holdNext("listMedicines");
  const dayAfterSamples = client.holdNext("day");
  void addSampleMedicines(client, clock)
    .then(() => writeSampleMonth(client, language))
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

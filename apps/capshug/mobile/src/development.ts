import type { AlarmClock } from "@quintal/apple";
import { createLocalAlarmClock } from "@quintal/apple/local";
import { phoneUserAgent } from "@quintal/auth/client";
import { developmentPhone } from "@quintal/phone/development";
import { capshug, useMedicines, type CapshugClient, type FirstRunOnDevice } from "@capshug/client";
import { createLocalCapshugClient, type LocalCapshugClient } from "@capshug/client/local";
import { pricing } from "@capshug/i18n";
import { randomUUID } from "expo-crypto";
import { Platform } from "react-native";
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
import { eventSchemas } from "./integrations/analytics/events.ts";
import { createLocalNotifications } from "./integrations/notifications/local.ts";
import { createLocalPhotos } from "./integrations/photo-picker/local.ts";
import { deviceTimeZone } from "./server.ts";
import { startingPoints } from "./starting-points.ts";

export const phone = developmentPhone({
  product: capshug,
  eventSchemas,
  pricing,
  dictation: sampleSentence,
  oldPhones: oldCapshugPhones,
  oldPhoneLabels: {
    everyday: "Medicines from before (5.0.1)",
    fiveZeroZero: "Medicines from before (5.0.0)",
    untidy: "Untidy medicines from before",
    skippedMove: "Skipped the move to 5.0",
    fourOnly: "Updated from 4.x, never opened 5.0",
    none: "No old app",
  },
  failNextImport: (client: LocalCapshugClient, error) => client.failNext("importLegacyData", error),
  useCount: () => useMedicines().data?.length,
  async deleteEverything(client) {
    for (const { id } of await client.listMedicines()) await client.deleteMedicine(id);
  },
  forgetFirstRun: ({ onboarding, firstMedicine }: FirstRunOnDevice) =>
    Promise.all([onboarding.forget(), firstMedicine.forget()]),
  startingPoints,
});

export function localDevice(alarms: AlarmClock) {
  const { photos, ...picker } = createLocalPhotos();
  const samplePhotos = Array.from({ length: 50 }, () => ({ base64: sampleBoxPhoto }));
  picker.willPick("camera", ...samplePhotos);
  picker.willPick("library", ...samplePhotos);
  return {
    photos,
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
  client.ai.answer(...Array.from({ length: 10 }, () => sampleReadings).flat());
  client.ai.answerMessagesWith(sampleReply);
  const listAfterSamples = client.holdNext("listMedicines");
  const dayAfterSamples = client.holdNext("day");
  const samples = addSampleMedicines(client, clock)
    .then(() => writeSampleMonth(client, language))
    .then(() => writeSampleChapters(client, language))
    .catch((error: unknown) => console.error("CAPSHUG_SAMPLES", error))
    .finally(() => {
      clock.hoursBack = 0;
      listAfterSamples();
      dayAfterSamples();
    });
  return phone.use(client, samples);
}

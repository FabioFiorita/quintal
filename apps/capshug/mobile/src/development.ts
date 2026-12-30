import type { AlarmClock } from "@quintal/apple";
import { createLocalAlarmClock } from "@quintal/apple/local";
import type { SessionStore } from "@quintal/auth/client";
import type { DevelopmentServer } from "@quintal/auth/mobile/start-client";
import { developmentPhone } from "@quintal/phone/development";
import { capshug, useMedicines, type CapshugClient, type FirstRunOnDevice } from "@capshug/client";
import { connectCapshugSandbox, type ConnectedCapshugSandbox } from "@capshug/client/sandbox";
import { pricing, type Locale } from "@capshug/i18n";
import { Platform } from "react-native";
import { sampleBoxPhoto, sampleSentence } from "./development-photo.ts";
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
  failNextImport: (client: ConnectedCapshugSandbox, error) =>
    client.failNext("importLegacyData", error),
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

export function developmentServer(
  language: Locale,
  session: SessionStore,
): DevelopmentServer<CapshugClient> {
  const about = { language, timeZone: deviceTimeZone() };
  return phone.server(session, about, connectCapshugSandbox);
}

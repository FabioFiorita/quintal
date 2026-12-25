import { capshug, firstRunOnDevice, type FirstRunOnDevice } from "@capshug/client";
import type { Locale } from "@capshug/i18n";
import { startPhoneIntegrations, type PhoneIntegrations } from "@quintal/phone/start";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlarmClock } from "@quintal/apple";
import { randomUUID } from "expo-crypto";
import { phoneAlarms } from "./alarms/apple.ts";
import { createExpoNotifications } from "./notifications/expo.ts";
import type { Notifications } from "./notifications/notifications.ts";
import { createExpoPhotos } from "./photo-picker/expo.ts";
import type { PhotoPicker } from "./photo-picker/photos.ts";
import { createExpoSharing } from "./share/expo.ts";
import type { FileSharing } from "./share/share.ts";
import { eventSchemas } from "./analytics/events.ts";
import { reviewRule } from "./review.ts";

export interface Integrations extends PhoneIntegrations<typeof eventSchemas>, FirstRunOnDevice {
  photos: PhotoPicker;
  sharing: FileSharing;
  notifications: Notifications;
  alarms: AlarmClock;
}

function development() {
  return __DEV__ ? (require("../development.ts") as typeof import("../development.ts")) : undefined;
}

function deviceIntegrations() {
  const alarms = phoneAlarms();
  const local = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim() ? undefined : development();
  if (local) return local.localDevice(alarms);
  return {
    alarms,
    photos: createExpoPhotos(),
    notifications: createExpoNotifications({
      storage: AsyncStorage,
      newId: randomUUID,
      criticalAlerts: process.env.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS === "on",
    }),
  };
}

export function startIntegrations(locale: Locale): Integrations {
  return {
    ...deviceIntegrations(),
    sharing: createExpoSharing(),
    ...startPhoneIntegrations({
      product: capshug,
      locale,
      eventSchemas,
      reviewRule,
      firstRunOnDevice,
      settings: {
        postHogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
        revenueCatKey: process.env.EXPO_PUBLIC_REVENUECAT_KEY,
        revenueCatTestStore: process.env.EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE,
        revenueCatPreviewOffering: process.env.EXPO_PUBLIC_REVENUECAT_PREVIEW_OFFERING,
        googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
        server: process.env.EXPO_PUBLIC_CAPSHUG_SERVER,
      },
      development: development()?.phone,
      keptOnDevice:
        process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development"
          ? (require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device"))
          : undefined,
    }),
  };
}

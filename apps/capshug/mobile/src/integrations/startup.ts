import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AlarmClock } from "@quintal/apple";
import { aiChoiceOnDevice, type AiChoiceOnDevice } from "@quintal/ai/client";
import { importOnDevice, type ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import type { ImportDevTools } from "@quintal/import/mobile/dev-tools";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";
import { Platform } from "react-native";
import { firstMedicineOnDevice, type FirstMedicineOnDevice } from "@capshug/client";
import type { Locale } from "@capshug/i18n";
import type { Haptics } from "@quintal/integrations/haptics";
import { createExpoHaptics } from "@quintal/integrations/haptics/mobile";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { startReporting } from "@quintal/integrations/mobile/start-reporting";
import type { ReviewPrompt } from "@quintal/integrations/review";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { randomUUID } from "expo-crypto";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import { phoneAlarms } from "./alarms/apple.ts";
import { createAnalytics, eventSchemas, type Analytics } from "./analytics/events.ts";
import { onboardingOnDevice, type OnboardingOnDevice } from "@quintal/onboarding/client";
import { firstRunFlow } from "../features/onboarding/flow.ts";
import { createExpoNotifications } from "./notifications/expo.ts";
import type { Notifications } from "./notifications/notifications.ts";
import { createExpoPhotos } from "./photo-picker/expo.ts";
import type { PhotoPicker } from "./photo-picker/photos.ts";
import type { Purchases } from "@quintal/subscriptions/mobile";

import { startPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import { startReviewPrompt } from "./review/prompt.ts";
import { createExpoSharing } from "./share/expo.ts";
import type { FileSharing } from "./share/share.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  haptics: Haptics;
  speech: SpeechRecognition;
  photos: PhotoPicker;
  sharing: FileSharing;
  purchases: Purchases;
  nativeSignIn: NativeSignIn;
  onboarding: OnboardingOnDevice;
  firstMedicine: FirstMedicineOnDevice;
  aiChoice: AiChoiceOnDevice;
  notifications: Notifications;
  alarms: AlarmClock;
  reviewPrompt: ReviewPrompt;
  oldAppData: OldAppData;
  importDevice: ImportOnDevice;
  devTools?: DevTools;
  importDevTools?: ImportDevTools;
  errorDetail?: (error: Error) => string;
}

function development() {
  return require("../development.ts") as typeof import("../development.ts");
}

function phoneNotifications() {
  return createExpoNotifications({
    storage: AsyncStorage,
    newId: randomUUID,
    criticalAlerts: process.env.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS === "on",
  });
}

function keepReportingOnDevice(key: string | undefined) {
  const kept =
    require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device");
  return kept.keepReportingOnDevice({ name: "Capshug", key, createAnalytics });
}

export function startIntegrations(locale: Locale): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const onboarding = onboardingOnDevice(AsyncStorage, firstRunFlow);
  const firstMedicine = firstMedicineOnDevice(AsyncStorage);
  const onPhone = {
    sharing: createExpoSharing(),
    purchases: startPurchases({
      name: "Capshug",
      key: process.env.EXPO_PUBLIC_REVENUECAT_KEY,
      allowTestStore: process.env.EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE,
      previewOffering: process.env.EXPO_PUBLIC_REVENUECAT_PREVIEW_OFFERING,
      development: __DEV__
        ? {
            purchases: () => development().developmentPurchases(locale),
            onBought: () => development().subscribeLocalClient(),
          }
        : undefined,
    }),
    nativeSignIn: createNativeSignIn({
      platform: Platform.OS,
      google: {
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      },
    }),
    onboarding,
    firstMedicine,
    aiChoice: aiChoiceOnDevice(AsyncStorage),
    oldAppData: createPhoneOldAppData({ newId: () => randomUUID() }),
    importDevice: importOnDevice(AsyncStorage, "capshug"),
  };
  if (__DEV__ && !key?.trim()) {
    const { review, ...kept } = development().developmentIntegrations(phoneAlarms());
    return {
      ...onPhone,
      ...kept,
      ...development().developmentOldAppData(
        onPhone.oldAppData,
        onPhone.importDevice,
        AsyncStorage,
      ),
      nativeSignIn: development().developmentNativeSignIn(
        onPhone.nativeSignIn,
        process.env.EXPO_PUBLIC_CAPSHUG_SERVER?.trim(),
      ),
      reviewPrompt: startReviewPrompt(review, AsyncStorage),
      devTools: development().developmentDevTools(onboarding, firstMedicine),
    };
  }
  const { review, ...reporting } =
    process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development"
      ? keepReportingOnDevice(key)
      : startReporting({
          name: "Capshug",
          key,
          createAnalytics,
          eventSchemas,
          storage: AsyncStorage,
        });
  return {
    ...onPhone,
    ...reporting,
    haptics: createExpoHaptics(),
    speech: createExpoSpeech(),
    photos: createExpoPhotos(),
    notifications: phoneNotifications(),
    alarms: phoneAlarms(),
    reviewPrompt: startReviewPrompt(review, AsyncStorage),
  };
}

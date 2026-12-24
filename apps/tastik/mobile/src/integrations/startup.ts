import AsyncStorage from "@react-native-async-storage/async-storage";

import { aiChoices, type AiChoices } from "@quintal/ai/client";
import { importOnDevice, type ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import type { ImportDevTools } from "@quintal/import/mobile/dev-tools";
import { randomUUID } from "expo-crypto";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";
import { Platform } from "react-native";
import { onboardingOnDevice, type OnboardingOnDevice } from "@quintal/onboarding/client";
import { starterListOnDevice, tastikOnboarding, type StarterListOnDevice } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import type { ReviewPrompt } from "@quintal/integrations/review";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import { startReporting } from "@quintal/integrations/mobile/start-reporting";
import { createAnalytics, eventSchemas, type Analytics } from "./analytics/events.ts";
import { createExpoFiles } from "./files/expo.ts";
import type { DeviceFiles } from "./files/files.ts";
import type { Haptics } from "@quintal/integrations/haptics";
import { createExpoHaptics } from "@quintal/integrations/haptics/mobile";
import type { Purchases } from "@quintal/subscriptions/mobile";
import { startPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import { startReviewPrompt } from "./review/prompt.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  haptics: Haptics;
  files: DeviceFiles;
  purchases: Purchases;
  nativeSignIn: NativeSignIn;
  speech: SpeechRecognition;
  onboarding: OnboardingOnDevice;
  starterList: StarterListOnDevice;
  aiChoice: AiChoices;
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

function keepReportingOnDevice(key: string | undefined) {
  const kept =
    require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device");
  return kept.keepReportingOnDevice({ name: "Tastik", key, createAnalytics });
}

export function startIntegrations(locale: Locale): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const onboarding = onboardingOnDevice(AsyncStorage, tastikOnboarding);
  const onPhone = {
    files: createExpoFiles(),
    purchases: startPurchases({
      name: "Tastik",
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
    starterList: starterListOnDevice(AsyncStorage),
    aiChoice: aiChoices(AsyncStorage),
    oldAppData: createPhoneOldAppData({ newId: () => randomUUID() }),
    importDevice: importOnDevice(AsyncStorage, "tastik"),
  };
  if (__DEV__ && !key?.trim()) {
    const { review, ...kept } = development().developmentIntegrations();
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
        process.env.EXPO_PUBLIC_TASTIK_SERVER?.trim(),
      ),
      reviewPrompt: startReviewPrompt(review, AsyncStorage),
      devTools: development().developmentDevTools(onboarding),
    };
  }
  const { review, ...reporting } =
    process.env.EXPO_PUBLIC_TASTIK_INTEGRATIONS === "development"
      ? keepReportingOnDevice(key)
      : startReporting({
          name: "Tastik",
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
    reviewPrompt: startReviewPrompt(review, AsyncStorage),
  };
}

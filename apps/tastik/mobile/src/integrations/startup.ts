import AsyncStorage from "@react-native-async-storage/async-storage";
import { aiChoiceOnDevice, type AiChoiceOnDevice } from "@quintal/ai/client";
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
import { errorContextSchema, type ErrorReporting } from "@quintal/integrations/mobile";
import type { ReviewPrompt } from "@quintal/integrations/review";
import { createExpoStoreReview } from "@quintal/integrations/review/mobile";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
} from "@quintal/integrations/mobile/posthog";
import { createAnalytics, eventSchemas, type Analytics } from "./analytics/events.ts";
import { createExpoFiles } from "./files/expo.ts";
import type { DeviceFiles } from "./files/files.ts";
import type { Haptics } from "@quintal/integrations/haptics";
import { createExpoHaptics } from "@quintal/integrations/haptics/mobile";
import type { Purchases } from "@quintal/subscriptions/mobile";
import { createRevenueCatPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import { startReviewPrompt } from "./review/prompt.ts";

const postHogHost = "https://us.i.posthog.com";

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
  aiChoice: AiChoiceOnDevice;
  reviewPrompt: ReviewPrompt;
  oldAppData: OldAppData;
  importDevice: ImportOnDevice;
  devTools?: DevTools;
  importDevTools?: ImportDevTools;
  errorDetail?: (error: Error) => string;
}

function startNativeSignIn(): NativeSignIn {
  return createNativeSignIn({
    platform: Platform.OS,
    google: {
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
    },
  });
}

function phoneOldAppData() {
  return createPhoneOldAppData({ newId: () => randomUUID() });
}

function onDevice() {
  return importOnDevice(AsyncStorage, "tastik");
}

function development() {
  return require("../development.ts") as typeof import("../development.ts");
}

function startPurchases(locale: Locale): Purchases {
  const key = process.env.EXPO_PUBLIC_REVENUECAT_KEY?.trim();
  if (key) {
    return createRevenueCatPurchases(key, {
      allowTestStore: process.env.EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE === "true",
      previewOffering: process.env.EXPO_PUBLIC_REVENUECAT_PREVIEW_OFFERING?.trim() || undefined,
      onBought: __DEV__ ? development().subscribeLocalClient : undefined,
    });
  }
  if (__DEV__) return development().developmentPurchases(locale);
  throw new Error("Set EXPO_PUBLIC_REVENUECAT_KEY when building the Tastik app for release.");
}

function keptOnDevice(
  key: string | undefined,
): Pick<Integrations, "analytics" | "reporting" | "reviewPrompt" | "errorDetail"> {
  if (key) {
    throw new Error(
      "Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_TASTIK_INTEGRATIONS=development and delete the test events afterwards.",
    );
  }
  const { createLocalAnalytics } =
    require("@quintal/integrations/mobile/local") as typeof import("@quintal/integrations/mobile/local");
  const { createLocalErrorReporting, errorDetail } =
    require("@quintal/integrations/error-reporting/local") as typeof import("@quintal/integrations/error-reporting/local");
  const { createLocalStoreReview } =
    require("@quintal/integrations/review/local") as typeof import("@quintal/integrations/review/local");
  return {
    analytics: createLocalAnalytics(createAnalytics).analytics,
    reporting: createLocalErrorReporting(errorContextSchema).reporting,
    reviewPrompt: startReviewPrompt(createLocalStoreReview().review, AsyncStorage),
    errorDetail,
  };
}

export function startIntegrations(locale: Locale): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !key) {
    const onboarding = onboardingOnDevice(AsyncStorage, tastikOnboarding);
    const importDevice = onDevice();
    const oldApp = development().developmentOldAppData(
      phoneOldAppData(),
      importDevice,
      AsyncStorage,
    );
    return {
      ...development().developmentIntegrations(),
      files: createExpoFiles(),
      purchases: startPurchases(locale),
      nativeSignIn: development().developmentNativeSignIn(
        startNativeSignIn(),
        process.env.EXPO_PUBLIC_TASTIK_SERVER?.trim(),
      ),
      onboarding,
      starterList: starterListOnDevice(AsyncStorage),
      aiChoice: aiChoiceOnDevice(AsyncStorage),
      reviewPrompt: startReviewPrompt(development().developmentStoreReview(), AsyncStorage),
      devTools: development().developmentDevTools(onboarding),
      oldAppData: oldApp.oldAppData,
      importDevice,
      importDevTools: oldApp.importDevTools,
    };
  }
  if (process.env.EXPO_PUBLIC_TASTIK_INTEGRATIONS === "development") {
    return {
      ...keptOnDevice(key),
      haptics: createExpoHaptics(),
      files: createExpoFiles(),
      purchases: startPurchases(locale),
      nativeSignIn: startNativeSignIn(),
      speech: createExpoSpeech(),
      onboarding: onboardingOnDevice(AsyncStorage, tastikOnboarding),
      starterList: starterListOnDevice(AsyncStorage),
      aiChoice: aiChoiceOnDevice(AsyncStorage),
      oldAppData: phoneOldAppData(),
      importDevice: onDevice(),
    };
  }
  if (!key) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the Tastik app for release.");
  }
  return {
    analytics: createPostHogAnalytics(
      createAnalytics,
      { key, host: postHogHost },
      eventSchemas,
      AsyncStorage,
    ),
    reporting: createPostHogErrorReporting({ key, host: postHogHost }),
    haptics: createExpoHaptics(),
    files: createExpoFiles(),
    purchases: startPurchases(locale),
    nativeSignIn: startNativeSignIn(),
    speech: createExpoSpeech(),
    onboarding: onboardingOnDevice(AsyncStorage, tastikOnboarding),
    starterList: starterListOnDevice(AsyncStorage),
    aiChoice: aiChoiceOnDevice(AsyncStorage),
    reviewPrompt: startReviewPrompt(createExpoStoreReview(), AsyncStorage),
    oldAppData: phoneOldAppData(),
    importDevice: onDevice(),
  };
}

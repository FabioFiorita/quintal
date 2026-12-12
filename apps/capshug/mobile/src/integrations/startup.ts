import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAppleModel, type AppleModel } from "@quintal/ai/apple";
import type { AlarmClock } from "@quintal/apple";
import { aiChoiceOnDevice, type AiChoiceOnDevice } from "@quintal/ai/client";
import { appleFoundationModel } from "@quintal/apple/mobile";
import { importOnDevice, type ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import type { ImportDevTools } from "@quintal/import/mobile/dev-tools";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";
import { Platform } from "react-native";
import { firstMedicineOnDevice, type FirstMedicineOnDevice } from "@capshug/client";
import type { Locale } from "@capshug/i18n";
import { errorContextSchema, type ErrorReporting } from "@quintal/integrations/mobile";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
} from "@quintal/integrations/mobile/posthog";
import type { ReviewPrompt } from "@quintal/integrations/review";
import { createExpoStoreReview } from "@quintal/integrations/review/mobile";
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
import {
  oldPurchaseOnDevice,
  type OldPurchaseOnDevice,
} from "@quintal/subscriptions/mobile/old-purchase";
import { createRevenueCatPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import { startReviewPrompt } from "./review/prompt.ts";
import { createExpoSharing } from "./share/expo.ts";
import type { FileSharing } from "./share/share.ts";

const postHogHost = "https://us.i.posthog.com";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  speech: SpeechRecognition;
  appleModel: AppleModel;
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
  oldPurchase: OldPurchaseOnDevice;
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
  throw new Error("Set EXPO_PUBLIC_REVENUECAT_KEY when building the Capshug app for release.");
}

function phoneNotifications() {
  return createExpoNotifications({
    storage: AsyncStorage,
    newId: randomUUID,
    criticalAlerts: process.env.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS === "on",
  });
}

function phoneAppleModel() {
  return createAppleModel(appleFoundationModel());
}

function phoneOldAppData() {
  return createPhoneOldAppData({ newId: () => randomUUID() });
}

function onDevice() {
  return importOnDevice(AsyncStorage, "capshug");
}

function oldPurchaseOnPhone() {
  return oldPurchaseOnDevice(AsyncStorage, "capshug");
}

function keptOnDevice(
  key: string | undefined,
): Pick<Integrations, "analytics" | "reporting" | "reviewPrompt" | "errorDetail"> {
  if (key) {
    throw new Error(
      "Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_CAPSHUG_INTEGRATIONS=development and delete the test events afterwards.",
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
  const onboarding = onboardingOnDevice(AsyncStorage, firstRunFlow);
  const firstMedicine = firstMedicineOnDevice(AsyncStorage);
  const aiChoice = aiChoiceOnDevice(AsyncStorage);
  if (__DEV__ && !key) {
    const importDevice = onDevice();
    const oldApp = development().developmentOldAppData(
      phoneOldAppData(),
      importDevice,
      AsyncStorage,
    );
    return {
      ...development().developmentIntegrations(phoneAlarms()),
      appleModel: development().developmentAppleModel(phoneAppleModel()),
      sharing: createExpoSharing(),
      purchases: startPurchases(locale),
      nativeSignIn: development().developmentNativeSignIn(
        startNativeSignIn(),
        process.env.EXPO_PUBLIC_CAPSHUG_SERVER?.trim(),
      ),
      onboarding,
      firstMedicine,
      aiChoice,
      reviewPrompt: startReviewPrompt(development().developmentStoreReview(), AsyncStorage),
      devTools: development().developmentDevTools(onboarding, firstMedicine, oldPurchaseOnPhone()),
      oldAppData: oldApp.oldAppData,
      importDevice,
      oldPurchase: oldPurchaseOnPhone(),
      importDevTools: oldApp.importDevTools,
    };
  }
  if (process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development") {
    return {
      ...keptOnDevice(key),
      speech: createExpoSpeech(),
      appleModel: phoneAppleModel(),
      photos: createExpoPhotos(),
      sharing: createExpoSharing(),
      purchases: startPurchases(locale),
      nativeSignIn: startNativeSignIn(),
      onboarding,
      firstMedicine,
      aiChoice,
      notifications: phoneNotifications(),
      alarms: phoneAlarms(),
      oldAppData: phoneOldAppData(),
      importDevice: onDevice(),
      oldPurchase: oldPurchaseOnPhone(),
    };
  }
  if (!key) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the Capshug app for release.");
  }
  return {
    analytics: createPostHogAnalytics(
      createAnalytics,
      { key, host: postHogHost },
      eventSchemas,
      AsyncStorage,
    ),
    reporting: createPostHogErrorReporting({ key, host: postHogHost }),
    speech: createExpoSpeech(),
    appleModel: phoneAppleModel(),
    photos: createExpoPhotos(),
    sharing: createExpoSharing(),
    purchases: startPurchases(locale),
    nativeSignIn: startNativeSignIn(),
    onboarding,
    firstMedicine,
    aiChoice,
    notifications: phoneNotifications(),
    alarms: phoneAlarms(),
    reviewPrompt: startReviewPrompt(createExpoStoreReview(), AsyncStorage),
    oldAppData: phoneOldAppData(),
    importDevice: onDevice(),
    oldPurchase: oldPurchaseOnPhone(),
  };
}

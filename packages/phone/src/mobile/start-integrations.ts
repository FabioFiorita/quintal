import AsyncStorage from "@react-native-async-storage/async-storage";
import { aiChoices, type AiChoices } from "@quintal/ai/client";
import type { DeviceStorage } from "@quintal/api/client";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { createNativeSignIn } from "@quintal/auth/native-sign-in/mobile";
import { importOnDevice, type ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import type { ImportDevTools } from "@quintal/import/mobile/dev-tools";
import type { EventAnalytics, EventSchemas } from "@quintal/integrations/analytics";
import type { Haptics } from "@quintal/integrations/haptics";
import { createExpoHaptics } from "@quintal/integrations/haptics/mobile";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import type * as KeptOnDevice from "@quintal/integrations/mobile/kept-on-device";
import { startReporting } from "@quintal/integrations/mobile/start-reporting";
import {
  createReviewPrompt,
  type ReviewPrompt,
  type ReviewRule,
  type StoreReview,
} from "@quintal/integrations/review";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import type { Locale } from "@quintal/i18n/locales";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type { Purchases } from "@quintal/subscriptions/mobile";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { startPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { Platform } from "react-native";
import type { DevelopmentPhone } from "./development.ts";
import type { StartingPointTools } from "./starting-points.tsx";

export interface PhoneIntegrations<Schemas extends EventSchemas> {
  analytics: EventAnalytics<Schemas>;
  reporting: ErrorReporting;
  haptics: Haptics;
  speech: SpeechRecognition;
  purchases: Purchases;
  nativeSignIn: NativeSignIn;
  aiChoice: AiChoices;
  reviewPrompt: ReviewPrompt;
  oldAppData: OldAppData;
  importDevice: ImportOnDevice;
  devTools?: DevTools;
  importDevTools?: ImportDevTools;
  startingPoints?: StartingPointTools;
  errorDetail?: (error: Error) => string;
}

export interface FirstRunOnPhone {
  onboarding: OnboardingOnDevice;
  forgetOnSignOut: (queryClient: QueryClient, sessionKey: QueryKey) => unknown;
}

interface BuildSettings {
  postHogKey: string | undefined;
  revenueCatKey: string | undefined;
  revenueCatTestStore: string | undefined;
  revenueCatPreviewOffering: string | undefined;
  googleWebClientId: string | undefined;
  googleIosClientId: string | undefined;
  server: string | undefined;
}

export function startPhoneIntegrations<Schemas extends EventSchemas, FirstRun extends object>({
  product: { name, prefix },
  locale,
  eventSchemas,
  reviewRule,
  firstRunOnDevice,
  settings,
  development,
  keptOnDevice,
}: {
  product: { readonly name: string; readonly prefix: string };
  locale: Locale;
  eventSchemas: Schemas;
  reviewRule: ReviewRule;
  firstRunOnDevice: (storage: DeviceStorage) => FirstRun;
  settings: BuildSettings;
  development: DevelopmentPhone<Schemas, FirstRun> | undefined;
  keptOnDevice: typeof KeptOnDevice | undefined;
}): PhoneIntegrations<Schemas> & FirstRun {
  const key = settings.postHogKey;
  const phone = {
    ...firstRunOnDevice(AsyncStorage),
    purchases: startPurchases({
      name,
      key: settings.revenueCatKey,
      allowTestStore: settings.revenueCatTestStore,
      previewOffering: settings.revenueCatPreviewOffering,
      development: development && {
        purchases: () => development.purchases(locale),
        onBought: development.subscribe,
      },
    }),
    nativeSignIn: createNativeSignIn({
      platform: Platform.OS,
      google: {
        webClientId: settings.googleWebClientId,
        iosClientId: settings.googleIosClientId,
      },
    }),
    aiChoice: aiChoices(AsyncStorage),
    oldAppData: createPhoneOldAppData({ newId: () => randomUUID() }),
    importDevice: importOnDevice(AsyncStorage, prefix),
  };
  const reviewPrompt = (review: StoreReview) =>
    createReviewPrompt({ review, storage: AsyncStorage, rule: reviewRule });
  if (development && !key?.trim()) {
    const { review, ...local } = development.integrations(phone, AsyncStorage, settings.server);
    return { ...phone, ...local, reviewPrompt: reviewPrompt(review) };
  }
  const { review, ...reporting } = keptOnDevice
    ? keptOnDevice.keepReportingOnDevice({ name, key, eventSchemas })
    : startReporting({ name, key, eventSchemas, storage: AsyncStorage });
  return {
    ...phone,
    ...reporting,
    haptics: createExpoHaptics(),
    speech: createExpoSpeech(),
    reviewPrompt: reviewPrompt(review),
  };
}

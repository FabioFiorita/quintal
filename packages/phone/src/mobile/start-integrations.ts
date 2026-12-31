import AsyncStorage from "@react-native-async-storage/async-storage";
import { aiChoices, type AiChoices } from "@quintal/ai/client";
import type { DeviceStorage } from "@quintal/api/client";
import { importOnDevice, type ImportOnDevice } from "@quintal/import/client";
import type { OldAppData } from "@quintal/import/device";
import { createPhoneOldAppData } from "@quintal/import/device/mobile";
import type { ImportDevTools } from "@quintal/import/mobile/dev-tools";
import type * as KeptOnDevice from "@quintal/integrations/mobile/kept-on-device";
import type { EventSchemas } from "@quintal/integrations/analytics";
import type { ReviewRule } from "@quintal/integrations/review";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import type { Locale } from "@quintal/i18n/locales";
import type { OnboardingOnDevice } from "@quintal/onboarding/client";
import type { Purchases } from "@quintal/subscriptions/mobile";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { startPurchases } from "@quintal/subscriptions/mobile/purchases/revenuecat";
import { randomUUID } from "expo-crypto";
import type { AppIntegrations, KeptUntilSignOut } from "./app-integrations.tsx";
import type { DevelopmentPhone } from "./development.ts";
import { startAppIntegrations, type AppBuildSettings } from "./start-app-integrations.ts";

export interface PhoneIntegrations<Schemas extends EventSchemas> extends AppIntegrations<Schemas> {
  speech: SpeechRecognition;
  purchases: Purchases;
  aiChoice: AiChoices;
  oldAppData: OldAppData;
  importDevice: ImportOnDevice;
  devTools?: DevTools;
  importDevTools?: ImportDevTools;
}

export interface FirstRunOnPhone extends KeptUntilSignOut {
  onboarding: OnboardingOnDevice;
}

interface BuildSettings extends AppBuildSettings {
  revenueCatKey: string | undefined;
  revenueCatTestStore: string | undefined;
  revenueCatPreviewOffering: string | undefined;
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
  const own = {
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
    aiChoice: aiChoices(AsyncStorage),
    oldAppData: createPhoneOldAppData({ newId: () => randomUUID() }),
    importDevice: importOnDevice(AsyncStorage, prefix),
  };
  const app = startAppIntegrations({
    product: { name },
    eventSchemas,
    reviewRule,
    settings,
    develop:
      development &&
      ((nativeSignIn) => development.integrations({ ...own, nativeSignIn }, settings.server)),
    keptOnDevice,
  });
  return { ...own, ...app, speech: app.speech ?? createExpoSpeech() };
}

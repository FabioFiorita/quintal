import { tastik, firstRunOnDevice, type FirstRunOnDevice } from "@tastik/client";
import type { Locale } from "@tastik/i18n";
import { startPhoneIntegrations, type PhoneIntegrations } from "@quintal/phone/start";
import { createExpoFiles } from "./files/expo.ts";
import type { DeviceFiles } from "./files/files.ts";
import { eventSchemas } from "./analytics/events.ts";
import { reviewRule } from "./review.ts";

export interface Integrations extends PhoneIntegrations<typeof eventSchemas>, FirstRunOnDevice {
  files: DeviceFiles;
}

export function startIntegrations(locale: Locale): Integrations {
  return {
    files: createExpoFiles(),
    ...startPhoneIntegrations({
      product: tastik,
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
        server: process.env.EXPO_PUBLIC_TASTIK_SERVER,
      },
      development: __DEV__
        ? (require("../development.ts") as typeof import("../development.ts")).phone
        : undefined,
      keptOnDevice:
        process.env.EXPO_PUBLIC_TASTIK_INTEGRATIONS === "development"
          ? (require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device"))
          : undefined,
    }),
  };
}

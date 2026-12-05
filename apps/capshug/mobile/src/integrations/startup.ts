import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Locale } from "@capshug/i18n";
import { errorContextSchema, type ErrorReporting } from "@quintal/integrations/mobile";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
} from "@quintal/integrations/mobile/posthog";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import type { DevTools } from "@quintal/subscriptions/mobile/dev-tools";
import { randomUUID } from "expo-crypto";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import { createAnalytics, eventSchemas, type Analytics } from "./analytics/events.ts";
import { createDeviceFirstRun } from "./first-run/device.ts";
import type { FirstRun } from "./first-run/first-run.ts";
import { createExpoNotifications } from "./notifications/expo.ts";
import type { Notifications } from "./notifications/notifications.ts";
import { createExpoPhotos } from "./photo-picker/expo.ts";
import type { PhotoPicker } from "./photo-picker/photos.ts";
import type { Purchases } from "./purchases/plans.ts";
import { createRevenueCatPurchases } from "./purchases/revenuecat.ts";
import { createExpoSharing } from "./share/expo.ts";
import type { FileSharing } from "./share/share.ts";

const postHogHost = "https://us.i.posthog.com";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  speech: SpeechRecognition;
  photos: PhotoPicker;
  sharing: FileSharing;
  purchases: Purchases;
  firstRun: FirstRun;
  notifications: Notifications;
  devTools?: DevTools;
}

function development() {
  return require("../development.ts") as typeof import("../development.ts");
}

function startPurchases(locale: Locale): Purchases {
  const key = process.env.EXPO_PUBLIC_REVENUECAT_KEY?.trim();
  if (key) {
    return createRevenueCatPurchases(key, {
      allowTestStore: process.env.EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE === "true",
    });
  }
  if (__DEV__) return development().developmentPurchases(locale);
  throw new Error("Set EXPO_PUBLIC_REVENUECAT_KEY when building the Capshug app for release.");
}

function phoneNotifications() {
  return createExpoNotifications({ storage: AsyncStorage, newId: randomUUID });
}

function keptOnDevice(key: string | undefined): Pick<Integrations, "analytics" | "reporting"> {
  if (key) {
    throw new Error(
      "Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_CAPSHUG_INTEGRATIONS=development and delete the test events afterwards.",
    );
  }
  const { createLocalAnalytics } =
    require("@quintal/integrations/mobile/local") as typeof import("@quintal/integrations/mobile/local");
  const { createLocalErrorReporting } =
    require("@quintal/integrations/error-reporting/local") as typeof import("@quintal/integrations/error-reporting/local");
  return {
    analytics: createLocalAnalytics(createAnalytics).analytics,
    reporting: createLocalErrorReporting(errorContextSchema).reporting,
  };
}

export function startIntegrations(locale: Locale): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  const firstRun = createDeviceFirstRun(AsyncStorage);
  if (__DEV__ && !key) {
    return {
      ...development().developmentIntegrations(),
      sharing: createExpoSharing(),
      purchases: startPurchases(locale),
      firstRun,
      devTools: development().developmentDevTools(firstRun),
    };
  }
  if (process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development") {
    return {
      ...keptOnDevice(key),
      speech: createExpoSpeech(),
      photos: createExpoPhotos(),
      sharing: createExpoSharing(),
      purchases: startPurchases(locale),
      firstRun,
      notifications: phoneNotifications(),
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
    photos: createExpoPhotos(),
    sharing: createExpoSharing(),
    purchases: startPurchases(locale),
    firstRun,
    notifications: phoneNotifications(),
  };
}

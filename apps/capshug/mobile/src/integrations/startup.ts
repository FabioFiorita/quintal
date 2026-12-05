import AsyncStorage from "@react-native-async-storage/async-storage";
import { errorContextSchema, type ErrorReporting } from "@quintal/integrations/mobile";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
} from "@quintal/integrations/mobile/posthog";
import type { SpeechRecognition } from "@quintal/integrations/speech";
import { createExpoSpeech } from "@quintal/integrations/speech/mobile";
import { createAnalytics, eventSchemas, type Analytics } from "./analytics/events.ts";
import { createExpoPhotos } from "./photo-picker/expo.ts";
import type { PhotoPicker } from "./photo-picker/photos.ts";
import { createExpoSharing } from "./share/expo.ts";
import type { FileSharing } from "./share/share.ts";

const postHogHost = "https://us.i.posthog.com";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  speech: SpeechRecognition;
  photos: PhotoPicker;
  sharing: FileSharing;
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

export function startIntegrations(): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !key) {
    const development = require("../development.ts") as typeof import("../development.ts");
    return { ...development.developmentIntegrations(), sharing: createExpoSharing() };
  }
  if (process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development") {
    return {
      ...keptOnDevice(key),
      speech: createExpoSpeech(),
      photos: createExpoPhotos(),
      sharing: createExpoSharing(),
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
  };
}

import { porcelain } from "@porcelain/client";
import {
  startAppIntegrations,
  type AppIntegrations,
  type KeptUntilSignOut,
} from "@quintal/phone/app/start";
import { forgetOnSignOut, onboarding } from "../kept.ts";
import { eventSchemas } from "./analytics/events.ts";
import { reviewRule } from "./review.ts";

export type Integrations = AppIntegrations<typeof eventSchemas> & KeptUntilSignOut;

export function startIntegrations(): Integrations {
  return {
    forgetOnSignOut,
    onboarding,
    ...startAppIntegrations({
      product: porcelain,
      eventSchemas,
      reviewRule,
      settings: {
        postHogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
        googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      },
      develop: undefined,
      keptOnDevice:
        __DEV__ || process.env.EXPO_PUBLIC_PORCELAIN_INTEGRATIONS === "development"
          ? (require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device"))
          : undefined,
    }),
  };
}

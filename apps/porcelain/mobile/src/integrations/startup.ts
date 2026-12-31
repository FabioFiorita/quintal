import { porcelain } from "@porcelain/client";
import type { PushData } from "@porcelain/contracts";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import type { OpeningNotifications } from "@quintal/integrations/notifications";
import {
  startAppIntegrations,
  type AppIntegrations,
  type KeptUntilSignOut,
} from "@quintal/phone/app/start";
import type { Locale } from "@quintal/i18n/locales";
import { forgetOnSignOut, onboarding } from "../kept.ts";
import { eventSchemas } from "./analytics/events.ts";
import { reviewNotifications } from "./notifications/expo.ts";
import { reviewRule } from "./review.ts";

export type Integrations = AppIntegrations<typeof eventSchemas> &
  KeptUntilSignOut & { notifications: OpeningNotifications<PushData> };

const develop = (locale: Locale) =>
  __DEV__
    ? (nativeSignIn: NativeSignIn) =>
        (require("../development.ts") as typeof import("../development.ts")).development(
          locale,
          nativeSignIn,
        )
    : undefined;

export function startIntegrations(locale: Locale): Integrations {
  return {
    forgetOnSignOut,
    onboarding,
    notifications: reviewNotifications(),
    ...startAppIntegrations({
      product: porcelain,
      eventSchemas,
      reviewRule,
      settings: {
        postHogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
        googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      },
      develop: develop(locale),
      keptOnDevice:
        process.env.EXPO_PUBLIC_PORCELAIN_INTEGRATIONS === "development"
          ? (require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device"))
          : undefined,
    }),
  };
}

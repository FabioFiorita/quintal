import { porcelain } from "@porcelain/client";
import type { PushData } from "@porcelain/contracts";
import type { NativeSignIn } from "@quintal/auth/native-sign-in";
import { reportWhile } from "@quintal/integrations/analytics/usage-switch";
import type { OpeningNotifications } from "@quintal/integrations/notifications";
import {
  startAppIntegrations,
  type AppIntegrations,
  type KeptUntilSignOut,
} from "@quintal/phone/app/start";
import type { Locale } from "@quintal/i18n/locales";
import { forgetOnSignOut, onboarding, usage } from "../kept.ts";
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
  const started = startAppIntegrations({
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
      process.env.EXPO_PUBLIC_PORCELAIN_INTEGRATIONS === "preview"
        ? (require("@quintal/integrations/mobile/kept-on-device") as typeof import("@quintal/integrations/mobile/kept-on-device"))
        : undefined,
  });
  return {
    forgetOnSignOut,
    onboarding,
    notifications: reviewNotifications(locale),
    ...started,
    ...reportWhile(() => usage.current() ?? usage.saved(), started),
  };
}

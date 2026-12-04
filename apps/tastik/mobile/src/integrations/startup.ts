import type { Locale } from "@tastik/i18n";
import type { Analytics } from "./analytics/events.ts";
import { createPostHogAnalytics } from "./analytics/posthog.ts";
import { createPostHogErrorReporting } from "./error-reporting/posthog.ts";
import type { ErrorReporting } from "./error-reporting/reports.ts";
import { createExpoHaptics } from "./haptics/expo.ts";
import type { Haptics } from "./haptics/haptics.ts";
import type { Purchases } from "./purchases/plans.ts";
import { createRevenueCatPurchases } from "./purchases/revenuecat.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  haptics: Haptics;
  purchases: Purchases;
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
  throw new Error("Set EXPO_PUBLIC_REVENUECAT_KEY when building the Tastik app for release.");
}

function keptOnDevice(key: string | undefined): Pick<Integrations, "analytics" | "reporting"> {
  if (key) {
    throw new Error(
      "Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_TASTIK_INTEGRATIONS=development and delete the test events afterwards.",
    );
  }
  const { createLocalAnalytics } =
    require("./analytics/local.ts") as typeof import("./analytics/local.ts");
  const { createLocalErrorReporting } =
    require("./error-reporting/local.ts") as typeof import("./error-reporting/local.ts");
  return {
    analytics: createLocalAnalytics().analytics,
    reporting: createLocalErrorReporting().reporting,
  };
}

export function startIntegrations(locale: Locale): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !key) {
    return { ...development().developmentIntegrations(), purchases: startPurchases(locale) };
  }
  if (process.env.EXPO_PUBLIC_TASTIK_INTEGRATIONS === "development") {
    return {
      ...keptOnDevice(key),
      haptics: createExpoHaptics(),
      purchases: startPurchases(locale),
    };
  }
  if (!key) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the Tastik app for release.");
  }
  return {
    analytics: createPostHogAnalytics(key),
    reporting: createPostHogErrorReporting(key),
    haptics: createExpoHaptics(),
    purchases: startPurchases(locale),
  };
}

export function reportUncaughtErrors(reporting: ErrorReporting) {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, fatal) => {
    reporting.report(error, { where: "app", fatal: fatal ?? false });
    previous(error, fatal);
  });
}

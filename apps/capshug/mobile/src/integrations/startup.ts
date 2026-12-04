import type { Analytics } from "./analytics/events.ts";
import { createPostHogAnalytics } from "./analytics/posthog.ts";
import { createPostHogErrorReporting } from "./error-reporting/posthog.ts";
import type { ErrorReporting } from "./error-reporting/reports.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
}

function keptOnDevice(key: string | undefined): Integrations {
  if (key) {
    throw new Error(
      "Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_CAPSHUG_INTEGRATIONS=development and delete the test events afterwards.",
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

export function startIntegrations(): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !key) {
    const development = require("../development.ts") as typeof import("../development.ts");
    return development.developmentIntegrations();
  }
  if (process.env.EXPO_PUBLIC_CAPSHUG_INTEGRATIONS === "development") return keptOnDevice(key);
  if (!key) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the Capshug app for release.");
  }
  return {
    analytics: createPostHogAnalytics(key),
    reporting: createPostHogErrorReporting(key),
  };
}

export function reportUncaughtErrors(reporting: ErrorReporting) {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, fatal) => {
    reporting.report(error, { where: "app", fatal: fatal ?? false });
    previous(error, fatal);
  });
}

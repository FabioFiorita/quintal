import type { Analytics } from "./analytics/events.ts";
import { createPostHogAnalytics } from "./analytics/posthog.ts";
import { createPostHogErrorReporting } from "./error-reporting/posthog.ts";
import type { ErrorReporting } from "./error-reporting/reports.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
}

export function startIntegrations(): Integrations {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !key) {
    const development = require("../development.ts") as typeof import("../development.ts");
    return development.developmentIntegrations();
  }
  if (!key) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the Tastik app for release.");
  }
  return { analytics: createPostHogAnalytics(key), reporting: createPostHogErrorReporting(key) };
}

export function reportUncaughtErrors(reporting: ErrorReporting) {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, fatal) => {
    reporting.report(error, { where: "app", fatal: fatal ?? false });
    previous(error, fatal);
  });
}

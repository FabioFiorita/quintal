import type { Analytics } from "./analytics/events.ts";
import type { ErrorReporting } from "./error-reporting/reports.ts";

export interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
}

declare global {
  interface Window {
    __tastik?: { analytics: () => unknown[]; errors: () => unknown[] };
  }
}

export async function startIntegrations(): Promise<Integrations> {
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? "";
  const local =
    import.meta.env.VITE_TASTIK_INTEGRATIONS === "local" || (import.meta.env.DEV && key === "");
  if (local) {
    const [{ createLocalAnalytics }, { createLocalErrorReporting }] = await Promise.all([
      import("./analytics/local.ts"),
      import("./error-reporting/local.ts"),
    ]);
    const analytics = createLocalAnalytics();
    const errors = createLocalErrorReporting();
    window.__tastik = { analytics: analytics.read, errors: errors.read };
    return { analytics: analytics.analytics, reporting: errors.reporting };
  }
  if (key === "") throw new Error("Set VITE_POSTHOG_KEY when building the web app for release.");
  const [{ createPostHogAnalytics }, { createPostHogErrorReporting }] = await Promise.all([
    import("./analytics/posthog.ts"),
    import("./error-reporting/posthog.ts"),
  ]);
  return {
    analytics: createPostHogAnalytics(key),
    reporting: createPostHogErrorReporting(key),
  };
}

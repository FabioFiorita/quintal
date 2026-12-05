import { sitePages } from "@tastik/i18n/site";
import { locales } from "@tastik/i18n/locales";
import type { Analytics } from "./analytics/events.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";

interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
}

const key = import.meta.env.PUBLIC_POSTHOG_KEY?.trim() ?? "";
const local =
  import.meta.env.PUBLIC_TASTIK_INTEGRATIONS === "local" || (import.meta.env.DEV && key === "");

let started: Promise<Integrations> | undefined;

async function start(): Promise<Integrations> {
  if (local) {
    const [{ createLocalAnalytics }, { createLocalErrorReporting }] = await Promise.all([
      import("./analytics/local.ts"),
      import("@quintal/integrations/error-reporting/local"),
    ]);
    const analytics = createLocalAnalytics();
    const errors = createLocalErrorReporting(errorContextSchema);
    window.__tastik = { analytics: analytics.read, errors: errors.read };
    return { analytics: analytics.analytics, reporting: errors.reporting };
  }
  if (key === "") throw new Error("Set PUBLIC_POSTHOG_KEY when building the site for release.");
  const [{ createPostHogAnalytics }, { createPostHogErrorReporting }] = await Promise.all([
    import("./analytics/posthog.ts"),
    import("./error-reporting/posthog.ts"),
  ]);
  return {
    analytics: createPostHogAnalytics(key),
    reporting: createPostHogErrorReporting(key),
  };
}

function withIntegrations(use: (integrations: Integrations) => void) {
  started ??= start();
  started.then(use).catch((error: unknown) => console.error(error));
}

export const analytics: Analytics = {
  pageViewed: (view) => withIntegrations((integrations) => integrations.analytics.pageViewed(view)),
  kindChosen: (kind) => withIntegrations((integrations) => integrations.analytics.kindChosen(kind)),
};

export const errorReporting: ErrorReporting = {
  report: (error, context) =>
    withIntegrations((integrations) => integrations.reporting.report(error, context)),
};

export function watchPage() {
  const page = sitePages.find((name) => name === document.body.dataset["page"]);
  const locale = locales.find((name) => name === document.documentElement.lang);
  if (!page) return;
  window.addEventListener("error", (event) =>
    errorReporting.report(event.error ?? event.message, { where: "page", page }),
  );
  window.addEventListener("unhandledrejection", (event) =>
    errorReporting.report(event.reason, { where: "promise", page }),
  );
  if (locale) analytics.pageViewed({ page, locale });
}

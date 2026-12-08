import { sitePages } from "@capshug/i18n/site";
import { locales } from "@capshug/i18n/locales";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import { followCallsToAction } from "@quintal/landing/web";
import {
  callsToAction,
  createAnalytics,
  eventSchemas,
  type Analytics,
} from "./analytics/events.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";

interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
}

const key = import.meta.env.PUBLIC_POSTHOG_KEY?.trim() ?? "";
const local =
  import.meta.env.PUBLIC_CAPSHUG_INTEGRATIONS === "local" || (import.meta.env.DEV && key === "");

let started: Promise<Integrations> | undefined;

async function start(): Promise<Integrations> {
  if (local) {
    const [{ createLocalAnalytics }, { createLocalErrorReporting }] = await Promise.all([
      import("./analytics/local.ts"),
      import("@quintal/integrations/error-reporting/local"),
    ]);
    const analytics = createLocalAnalytics();
    const errors = createLocalErrorReporting(errorContextSchema);
    window.__capshug = { analytics: analytics.read, errors: errors.read };
    return { analytics: analytics.analytics, reporting: errors.reporting };
  }
  if (key === "") throw new Error("Set PUBLIC_POSTHOG_KEY when building the site for release.");
  const { createPostHogAnalytics, createPostHogErrorReporting } =
    await import("@quintal/integrations/web/posthog");
  return {
    analytics: createPostHogAnalytics(createAnalytics, key, eventSchemas),
    reporting: createPostHogErrorReporting(key, errorContextSchema),
  };
}

function withIntegrations(use: (integrations: Integrations) => void) {
  started ??= start();
  started.then(use).catch((error: unknown) => console.error(error));
}

export const analytics: Analytics = {
  pageViewed: (view) => withIntegrations((integrations) => integrations.analytics.pageViewed(view)),
  callToActionClicked: (click) =>
    withIntegrations((integrations) => integrations.analytics.callToActionClicked(click)),
  heroChoiceChosen: (choice) =>
    withIntegrations((integrations) => integrations.analytics.heroChoiceChosen(choice)),
};

export const errorReporting: ErrorReporting = {
  report: (error, context) =>
    withIntegrations((integrations) => integrations.reporting.report(error, context)),
};

export function watchPage() {
  const page = sitePages.find((name) => name === document.body.dataset["page"]);
  const locale = locales.find((name) => name === document.documentElement.lang);
  if (!page) return;
  reportUncaughtPageErrors((error, from) =>
    errorReporting.report(error, { where: from === "error" ? "page" : "promise", page }),
  );
  if (locale) analytics.pageViewed({ page, locale });
  followCallsToAction(callsToAction, (click) => analytics.callToActionClicked(click));
}

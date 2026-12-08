import { sitePages } from "@tastik/i18n/site";
import { locales } from "@tastik/i18n/locales";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import { followCallsToAction } from "@quintal/landing/web";
import {
  callsToAction,
  createAnalytics,
  eventSchemas,
  type Analytics,
} from "./analytics/events.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";
import type { MacReleases } from "./releases/releases.ts";

interface Integrations {
  analytics: Analytics;
  reporting: ErrorReporting;
  releases: MacReleases;
}

const key = import.meta.env.PUBLIC_POSTHOG_KEY?.trim() ?? "";
const local =
  import.meta.env.PUBLIC_TASTIK_INTEGRATIONS === "local" || (import.meta.env.DEV && key === "");

let started: Promise<Integrations> | undefined;

async function start(): Promise<Integrations> {
  if (local) {
    const [
      { createLocalAnalytics },
      { createLocalErrorReporting },
      { createLocalReleases },
      { sampleReleases },
    ] = await Promise.all([
      import("./analytics/local.ts"),
      import("@quintal/integrations/error-reporting/local"),
      import("./releases/local.ts"),
      import("../features/mac-download/sample-releases.ts"),
    ]);
    const analytics = createLocalAnalytics();
    const errors = createLocalErrorReporting(errorContextSchema);
    window.__tastik = { analytics: analytics.read, errors: errors.read };
    const sample = new URLSearchParams(location.search).get("releases");
    const releases = sample === "none" || sample === "draft" ? sample : "published";
    return {
      analytics: analytics.analytics,
      reporting: errors.reporting,
      releases: createLocalReleases(sampleReleases[releases]),
    };
  }
  if (key === "") throw new Error("Set PUBLIC_POSTHOG_KEY when building the site for release.");
  const [{ createPostHogAnalytics, createPostHogErrorReporting }, { createGitHubReleases }] =
    await Promise.all([
      import("@quintal/integrations/web/posthog"),
      import("./releases/github.ts"),
    ]);
  return {
    analytics: createPostHogAnalytics(createAnalytics, key, eventSchemas),
    reporting: createPostHogErrorReporting(key, errorContextSchema),
    releases: createGitHubReleases(),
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

export const macReleases: MacReleases = {
  newest: async () => {
    started ??= start();
    return (await started).releases.newest();
  },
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

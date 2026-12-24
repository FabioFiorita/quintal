import type { ErrorReporting } from "@quintal/integrations/error-reporting";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import {
  siteErrorContext,
  siteLocales,
  visitSource,
  type SiteAnalytics,
  type SiteEvents,
} from "../contracts/index.ts";
import { followCallsToAction, whenAPersonIsHere } from "./page.ts";

export interface SiteRecordings {
  analytics: () => unknown[];
  errors: () => unknown[];
}

export function connectSite<Page extends string, Action extends string, Choice extends string>({
  events,
  postHogKey,
  local,
  onLocalStart,
}: {
  events: SiteEvents<Page, Action, Choice>;
  postHogKey: string;
  local: (() => Promise<typeof import("./local.ts")>) | undefined;
  onLocalStart: (read: SiteRecordings) => void;
}) {
  interface Integrations {
    analytics: SiteAnalytics<Page, Action, Choice>;
    reporting: ErrorReporting<{ where: "page" | "promise"; page: Page }>;
  }

  let started: Promise<Integrations> | undefined;

  async function start(): Promise<Integrations> {
    if (local) {
      const { startLocal } = await local();
      const { read, ...integrations } = startLocal(events);
      onLocalStart(read);
      return integrations;
    }
    if (postHogKey === "") {
      throw new Error("Set PUBLIC_POSTHOG_KEY when building the site for release.");
    }
    const { createPostHogAnalytics, createPostHogErrorReporting } =
      await import("@quintal/integrations/web/posthog");
    return {
      analytics: createPostHogAnalytics(events.createAnalytics, postHogKey, events.eventSchemas),
      reporting: createPostHogErrorReporting(postHogKey, siteErrorContext(events.pages)),
    };
  }

  function withIntegrations(use: (integrations: Integrations) => void) {
    started ??= start();
    started.then(use).catch((error: unknown) => console.error(error));
  }

  const analytics: SiteAnalytics<Page, Action, Choice> = {
    pageViewed: (view) => withIntegrations((site) => site.analytics.pageViewed(view)),
    callToActionClicked: (click) =>
      withIntegrations((site) => site.analytics.callToActionClicked(click)),
    heroChoiceChosen: (choice) =>
      withIntegrations((site) => site.analytics.heroChoiceChosen(choice)),
  };

  function watchPage() {
    const page = events.pages.find((name) => name === document.body.dataset["page"]);
    const locale = siteLocales.find((name) => name === document.documentElement.lang);
    if (!page) return;
    reportUncaughtPageErrors((error, from) =>
      withIntegrations(({ reporting }) =>
        reporting.report(error, { where: from === "error" ? "page" : "promise", page }),
      ),
    );
    if (locale) {
      const source = visitSource({ address: location.href, referrer: document.referrer });
      whenAPersonIsHere(() => analytics.pageViewed({ page, locale, source }));
    }
    followCallsToAction(events.actions, (click) => analytics.callToActionClicked(click));
  }

  return { analytics, watchPage };
}

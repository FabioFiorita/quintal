import { locales } from "@quintal/i18n/locales";
import type { EventAnalytics } from "@quintal/integrations/analytics";
import type { ErrorReporting } from "@quintal/integrations/error-reporting";
import { countsThisBrowser } from "@quintal/integrations/web/counted";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import { siteErrorContext, visitSource, type SiteEvents } from "../contracts/index.ts";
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
  type SiteAnalytics = EventAnalytics<SiteEvents<Page, Action, Choice>["eventSchemas"]>;
  interface Integrations {
    analytics: SiteAnalytics;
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
      analytics: createPostHogAnalytics(events.eventSchemas, postHogKey),
      reporting: createPostHogErrorReporting(postHogKey, siteErrorContext(events.pages)),
    };
  }

  function withIntegrations(use: (integrations: Integrations) => void) {
    started ??= start();
    started.then(use).catch((error: unknown) => console.error(error));
  }

  const analytics: SiteAnalytics = {
    record: (event, properties) =>
      withIntegrations((site) => site.analytics.record(event, properties)),
  };

  function watchPage() {
    countsThisBrowser();
    const page = events.pages.find((name) => name === document.body.dataset["page"]);
    const locale = locales.find((name) => name === document.documentElement.lang);
    if (!page) return;
    reportUncaughtPageErrors((error, from) =>
      withIntegrations(({ reporting }) =>
        reporting.report(error, { where: from === "error" ? "page" : "promise", page }),
      ),
    );
    if (locale) {
      const source = visitSource({ address: location.href, referrer: document.referrer });
      whenAPersonIsHere(() => analytics.record("page_viewed", { page, locale, source }));
    }
    followCallsToAction(events.actions, (click) =>
      analytics.record("call_to_action_clicked", click),
    );
  }

  return { analytics, watchPage };
}

import { createLocalAnalytics } from "@quintal/integrations/analytics/local";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { siteErrorContext, type SiteEvents } from "../contracts/index.ts";

export function startLocal<Page extends string, Action extends string, Choice extends string>(
  events: SiteEvents<Page, Action, Choice>,
) {
  const analytics = createLocalAnalytics(events.createAnalytics);
  const errors = createLocalErrorReporting(siteErrorContext(events.pages));
  return {
    analytics: analytics.analytics,
    reporting: errors.reporting,
    read: { analytics: analytics.read, errors: errors.read },
  };
}

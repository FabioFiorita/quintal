import type { EventSchemas } from "../analytics/events.ts";
import { createLocalAnalytics } from "../analytics/local.ts";
import { createLocalErrorReporting } from "../error-reporting/local.ts";
import { pageErrorSchema } from "./error-reporting.ts";
import type { PageReporting, PageReportingOptions } from "./start-reporting.ts";

export interface ReadInPage {
  readonly analytics: () => unknown[];
  readonly errors: () => unknown[];
}

export function keepReportingInPage<Schemas extends EventSchemas, Screen extends string>({
  eventSchemas,
  screens,
}: PageReportingOptions<Schemas, Screen>): PageReporting<Schemas, Screen> & {
  readonly read: ReadInPage;
} {
  const analytics = createLocalAnalytics(eventSchemas);
  const errors = createLocalErrorReporting(pageErrorSchema(screens));
  return {
    analytics: analytics.analytics,
    reporting: errors.reporting,
    read: { analytics: analytics.read, errors: errors.read },
  };
}

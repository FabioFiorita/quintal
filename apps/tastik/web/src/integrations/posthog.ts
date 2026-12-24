import type { WebPostHogOptions } from "@quintal/integrations/web/posthog";
import {
  type Analytics,
  type AnalyticsEntry,
  createAnalytics,
  eventSchemas,
} from "./analytics/events.ts";

import { errorContextSchema, type ErrorReporting } from "./error-reporting/reports.ts";

type PostHogModule = Pick<
  typeof import("@quintal/integrations/web/posthog"),
  "createPostHogAnalytics" | "createPostHogErrorReporting"
>;

export function postHogInTheBackground(
  loading: Promise<PostHogModule>,
  key: string,
  app: WebPostHogOptions["app"],
): { analytics: Analytics; reporting: ErrorReporting } {
  const options = { keepVisitor: true, app };
  const started = loading
    .then(({ createPostHogAnalytics, createPostHogErrorReporting }) => ({
      record: createPostHogAnalytics(
        (record: (entry: AnalyticsEntry) => void) => record,
        key,
        eventSchemas,
        options,
      ),
      reporting: createPostHogErrorReporting(key, errorContextSchema, options),
    }))
    .catch((error: unknown) => console.error(error));

  return {
    analytics: createAnalytics((entry) => void started.then((postHog) => postHog?.record(entry))),
    reporting: {
      report: (error, context) =>
        void started.then((postHog) => postHog?.reporting.report(error, context)),
    },
  };
}

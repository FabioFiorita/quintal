import { createAnalytics } from "@quintal/integrations/analytics";
import type { WebPostHogOptions } from "@quintal/integrations/web/posthog";
import { type Analytics, eventSchemas } from "./analytics/events.ts";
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
      analytics: createPostHogAnalytics(eventSchemas, key, options),
      reporting: createPostHogErrorReporting(key, errorContextSchema, options),
    }))
    .catch((error: unknown) => console.error(error));

  return {
    analytics: createAnalytics(
      eventSchemas,
      ({ event, properties }) =>
        void started.then((postHog) => postHog?.analytics.record(event, properties)),
    ),
    reporting: {
      report: (error, context) =>
        void started.then((postHog) => postHog?.reporting.report(error, context)),
    },
  };
}

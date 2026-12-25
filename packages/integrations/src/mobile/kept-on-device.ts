import { createLocalErrorReporting, errorDetail } from "../error-reporting/local.ts";
import { createLocalStoreReview } from "../review/local.ts";
import { errorContextSchema } from "./error-reporting.ts";
import { createLocalAnalytics } from "../analytics/local.ts";
import type { StartReportingOptions, StartedReporting } from "./start-reporting.ts";

export type LogIntegration = (
  kind: "ANALYTICS" | "ERROR" | "REVIEW_REQUESTED",
  entry: object,
) => void;

export function keepReportingOnDevice<Entry extends { properties: object }, Analytics>({
  name,
  key,
  createAnalytics,
  log,
}: Pick<StartReportingOptions<Entry, Analytics>, "name" | "key" | "createAnalytics"> & {
  readonly log?: LogIntegration;
}): StartedReporting<Analytics> {
  if (key?.trim()) {
    throw new Error(
      `Development builds send no analytics or error reports, so leave EXPO_PUBLIC_POSTHOG_KEY unset. To test the PostHog integration, build without EXPO_PUBLIC_${name.toUpperCase()}_INTEGRATIONS=development and delete the test events afterwards.`,
    );
  }
  const store = createLocalStoreReview();
  return {
    analytics: createLocalAnalytics(createAnalytics, (entry) => log?.("ANALYTICS", entry))
      .analytics,
    reporting: createLocalErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
      log?.("ERROR", { message: error.message, where, fatal }),
    ).reporting,
    review: {
      isAvailable: () => store.review.isAvailable(),
      async requestReview() {
        await store.review.requestReview();
        log?.("REVIEW_REQUESTED", { requests: store.requests() });
      },
    },
    errorDetail,
  };
}

import type { EventAnalytics, EventSchemas } from "../analytics/events.ts";
import { createExpoStoreReview } from "../review/mobile.ts";
import type { StoreReview } from "../review/review.ts";
import type { ErrorReporting } from "./error-reporting.ts";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
  type DeviceStorage,
} from "./posthog.ts";

export interface StartReportingOptions<Schemas extends EventSchemas> {
  readonly name: string;
  readonly key: string | undefined;
  readonly eventSchemas: Schemas;
}

export interface StartedReporting<Schemas extends EventSchemas> {
  readonly analytics: EventAnalytics<Schemas>;
  readonly reporting: ErrorReporting;
  readonly review: StoreReview;
  readonly errorDetail?: (error: Error) => string;
}

const postHogHost = "https://us.i.posthog.com";

export function startReporting<Schemas extends EventSchemas>({
  name,
  key,
  eventSchemas,
  storage,
}: StartReportingOptions<Schemas> & {
  readonly storage: DeviceStorage;
}): StartedReporting<Schemas> {
  const projectKey = key?.trim();
  if (!projectKey) {
    throw new Error(`Set EXPO_PUBLIC_POSTHOG_KEY when building the ${name} app for release.`);
  }
  const project = { key: projectKey, host: postHogHost };
  return {
    analytics: createPostHogAnalytics(eventSchemas, project, storage),
    reporting: createPostHogErrorReporting(project),
    review: createExpoStoreReview(),
  };
}

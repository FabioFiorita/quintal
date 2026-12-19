import type { ZodObject } from "zod";
import { createExpoStoreReview } from "../review/mobile.ts";
import type { StoreReview } from "../review/review.ts";
import type { ErrorReporting } from "./error-reporting.ts";
import {
  createPostHogAnalytics,
  createPostHogErrorReporting,
  type DeviceStorage,
  type EventProperties,
} from "./posthog.ts";

export interface StartReportingOptions<Entry, Analytics> {
  readonly name: string;
  readonly key: string | undefined;
  readonly createAnalytics: (record: (entry: Entry) => void) => Analytics;
}

export interface StartedReporting<Analytics> {
  readonly analytics: Analytics;
  readonly reporting: ErrorReporting;
  readonly review: StoreReview;
  readonly errorDetail?: (error: Error) => string;
}

const postHogHost = "https://us.i.posthog.com";

export function startReporting<
  Entry extends { event: string; properties: EventProperties },
  Analytics,
>({
  name,
  key,
  createAnalytics,
  eventSchemas,
  storage,
}: StartReportingOptions<Entry, Analytics> & {
  readonly eventSchemas: Readonly<Record<Entry["event"], ZodObject>>;
  readonly storage: DeviceStorage;
}): StartedReporting<Analytics> {
  const projectKey = key?.trim();
  if (!projectKey) {
    throw new Error(`Set EXPO_PUBLIC_POSTHOG_KEY when building the ${name} app for release.`);
  }
  const project = { key: projectKey, host: postHogHost };
  return {
    analytics: createPostHogAnalytics(createAnalytics, project, eventSchemas, storage),
    reporting: createPostHogErrorReporting(project),
    review: createExpoStoreReview(),
  };
}

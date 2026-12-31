import { createAnalytics, type EventAnalytics, type EventSchemas } from "../analytics/events.ts";
import { pageErrorSchema, type PageErrorReporting } from "./error-reporting.ts";
import type { WebPostHogOptions } from "./posthog.ts";

type PostHogModule = Pick<
  typeof import("./posthog.ts"),
  "createPostHogAnalytics" | "createPostHogErrorReporting"
>;

export interface PageReportingOptions<Schemas extends EventSchemas, Screen extends string> {
  readonly eventSchemas: Schemas;
  readonly screens: readonly Screen[];
}

export interface PageReporting<Schemas extends EventSchemas, Screen extends string> {
  readonly analytics: EventAnalytics<Schemas>;
  readonly reporting: PageErrorReporting<Screen>;
}

export function startPageReporting<Schemas extends EventSchemas, Screen extends string>(
  {
    eventSchemas,
    screens,
    key,
    app,
  }: PageReportingOptions<Schemas, Screen> & {
    readonly key: string | undefined;
    readonly app: WebPostHogOptions["app"];
  },
  load: () => Promise<PostHogModule> = () => import("./posthog.ts"),
): PageReporting<Schemas, Screen> {
  const projectKey = key?.trim();
  if (!projectKey) throw new Error("Set VITE_POSTHOG_KEY when building the web app for release.");
  const options = { keepVisitor: true, app };
  const started = load()
    .then(({ createPostHogAnalytics, createPostHogErrorReporting }) => ({
      analytics: createPostHogAnalytics(eventSchemas, projectKey, options),
      reporting: createPostHogErrorReporting(projectKey, pageErrorSchema(screens), options),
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

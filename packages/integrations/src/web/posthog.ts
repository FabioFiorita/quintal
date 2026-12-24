import { ErrorTrackingExtensions } from "posthog-js/dist/extension-bundles";
import { PostHog, type BeforeSendFn } from "posthog-js/dist/module.slim.no-external";
import type { ZodObject, z } from "zod";
import { declaredProperties } from "../analytics/declared-properties.ts";
import { safeErrorProperty } from "../error-reporting/exceptions.ts";
import { createErrorReporting, type ErrorReporting } from "../error-reporting/reports.ts";
import { countsThisBrowser } from "./counted.ts";

export interface WebPostHogOptions {
  readonly host?: string;
  readonly keepVisitor?: boolean;
  readonly allowHeadless?: boolean;
  readonly app?: { readonly name: "web" | "desktop"; readonly version: string };
}

const sdkProperties = ["distinct_id", "token", "$process_person_profile", "$geoip_disable"];

function startPostHog(
  key: string,
  {
    host = "https://us.i.posthog.com",
    keepVisitor = false,
    allowHeadless = false,
  }: WebPostHogOptions,
  beforeSend: BeforeSendFn,
) {
  return new PostHog().init(key, {
    api_host: host,
    advanced_disable_flags: true,
    autocapture: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_performance: false,
    disable_compression: true,
    ...(keepVisitor ? { persistence: "localStorage" as const } : { disable_persistence: true }),
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    extensionClasses: ErrorTrackingExtensions,
    opt_out_useragent_filter: allowHeadless,
    person_profiles: "never",
    rageclick: false,
    request_batching: false,
    before_send: beforeSend,
  });
}

function appProperties({ app }: WebPostHogOptions) {
  return app ? { app: app.name, $app_version: app.version } : {};
}

function kept(properties: Record<string, unknown> | undefined, names: ReadonlySet<string>) {
  return Object.entries(properties ?? {}).filter(([name]) => names.has(name));
}

export function createPostHogAnalytics<
  Entry extends { event: string; properties: object },
  Analytics,
>(
  createAnalytics: (record: (entry: Entry) => void) => Analytics,
  key: string,
  eventSchemas: Readonly<Record<Entry["event"], ZodObject>>,
  options: WebPostHogOptions = {},
): Analytics {
  if (!countsThisBrowser()) return createAnalytics(() => {});
  const sdk = startPostHog(key, options, (event) => {
    if (!event) return null;
    const properties = declaredProperties(eventSchemas, event.event, event.properties);
    if (!properties) return null;
    return {
      ...event,
      properties: {
        ...Object.fromEntries(kept(event.properties, new Set(sdkProperties))),
        ...properties,
        ...appProperties(options),
      },
    };
  });
  return createAnalytics(({ event, properties }) =>
    sdk.capture(event, { ...properties, $geoip_disable: true }),
  );
}

const errorProperties = [
  ...sdkProperties,
  "$exception_list",
  "$exception_level",
  "$browser",
  "$browser_version",
  "$os",
  "$os_version",
];

export function createPostHogErrorReporting<Schema extends ZodObject>(
  key: string,
  contextSchema: Schema,
  options: WebPostHogOptions = {},
): ErrorReporting<z.infer<Schema>> {
  const keptProperties = new Set([...errorProperties, ...Object.keys(contextSchema.shape)]);
  const sdk = startPostHog(key, options, (event) => {
    if (!event || event.event !== "$exception") return null;
    return {
      ...event,
      properties: {
        ...Object.fromEntries(kept(event.properties, keptProperties).map(safeErrorProperty)),
        ...appProperties(options),
      },
    };
  });
  return createErrorReporting(contextSchema, ({ error, ...context }) =>
    sdk.captureException(error, { ...context, $geoip_disable: true }),
  );
}

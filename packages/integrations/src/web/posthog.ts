import { PostHog, type BeforeSendFn } from "posthog-js/no-external";
import type { ZodObject, z } from "zod";
import { declaredProperties } from "../analytics/declared-properties.ts";
import { createErrorReporting, type ErrorReporting } from "../error-reporting/reports.ts";

export interface WebPostHogOptions {
  readonly host?: string;
  readonly keepVisitor?: boolean;
  readonly allowHeadless?: boolean;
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
    opt_out_useragent_filter: allowHeadless,
    person_profiles: "never",
    rageclick: false,
    request_batching: false,
    before_send: beforeSend,
  });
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
  const sdk = startPostHog(key, options, (event) => {
    if (!event) return null;
    const properties = declaredProperties(eventSchemas, event.event, event.properties);
    if (!properties) return null;
    return {
      ...event,
      properties: {
        ...Object.fromEntries(kept(event.properties, new Set(sdkProperties))),
        ...properties,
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

function withoutAddressQueries(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutAddressQueries);
  if (typeof value === "string") return withoutQuery(value);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, entry]) => [name, withoutAddressQueries(entry)]),
  );
}

function withoutQuery(text: string): string {
  return text.replace(/(https?:\/\/[^\s?#"']*)[?#][^\s"']*/g, "$1");
}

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
      properties: Object.fromEntries(
        kept(event.properties, keptProperties).map(([name, value]) => [
          name,
          name === "$exception_list" ? withoutAddressQueries(value) : value,
        ]),
      ),
    };
  });
  return createErrorReporting(contextSchema, ({ error, ...context }) =>
    sdk.captureException(error, { ...context, $geoip_disable: true }),
  );
}

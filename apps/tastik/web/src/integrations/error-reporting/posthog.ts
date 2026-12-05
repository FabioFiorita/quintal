import { PostHog } from "posthog-js/no-external";
import { createErrorReporting } from "@quintal/integrations/error-reporting";
import { errorContextSchema } from "./reports.ts";

const keptProperties = new Set([
  "distinct_id",
  "token",
  "$process_person_profile",
  "$exception_list",
  "$exception_level",
  "$browser",
  "$browser_version",
  "$os",
  "$os_version",
  "$geoip_disable",
  "where",
  "screen",
]);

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

export function createPostHogErrorReporting(
  key: string,
  { host = "https://us.i.posthog.com", allowHeadless = false } = {},
) {
  const sdk = new PostHog().init(key, {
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
    disable_persistence: true,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    opt_out_useragent_filter: allowHeadless,
    person_profiles: "never",
    rageclick: false,
    request_batching: false,
    before_send: (event) => {
      if (!event || event.event !== "$exception") return null;
      return {
        ...event,
        properties: Object.fromEntries(
          Object.entries(event.properties ?? {})
            .filter(([name]) => keptProperties.has(name))
            .map(([name, value]) => [
              name,
              name === "$exception_list" ? withoutAddressQueries(value) : value,
            ]),
        ),
      };
    },
  });
  return createErrorReporting(errorContextSchema, ({ error, where, screen }) =>
    sdk.captureException(error, { where, screen, $geoip_disable: true }),
  );
}

import { PostHog } from "posthog-js/no-external";
import { createAnalytics, declaredProperties } from "./events.ts";

const sdkProperties = new Set([
  "distinct_id",
  "token",
  "$process_person_profile",
  "$geoip_disable",
]);

export function createPostHogAnalytics(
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
    persistence: "localStorage",
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    opt_out_useragent_filter: allowHeadless,
    person_profiles: "never",
    rageclick: false,
    request_batching: false,
    before_send: (event) => {
      if (!event) return null;
      const properties = declaredProperties(event.event, event.properties);
      if (!properties) return null;
      return {
        ...event,
        properties: {
          ...Object.fromEntries(
            Object.entries(event.properties ?? {}).filter(([name]) => sdkProperties.has(name)),
          ),
          ...properties,
        },
      };
    },
  });
  return createAnalytics(({ event, properties }) =>
    sdk.capture(event, { ...properties, $geoip_disable: true }),
  );
}

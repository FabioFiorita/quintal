import { PostHog } from "posthog-js/no-external";
import { createAnalytics } from "./events.ts";

const captureProperties = new Set([
  "screen",
  "count",
  "boundary",
  "distinct_id",
  "token",
  "$process_person_profile",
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
    disable_persistence: true,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    ip: false,
    opt_out_useragent_filter: allowHeadless,
    person_profiles: "never",
    rageclick: false,
    request_batching: false,
    before_send: (event) =>
      event && {
        ...event,
        properties: Object.fromEntries(
          Object.entries(event.properties ?? {}).filter(([key]) => captureProperties.has(key)),
        ),
      },
  });
  return createAnalytics(({ event, properties }) => sdk.capture(event, properties));
}

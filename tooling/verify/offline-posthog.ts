/**
 * The Chromium switch that keeps a packaged build from reaching PostHog. A production build carries
 * the real PostHog key, so a check that opens it would otherwise count as a person using the app.
 */
export const offlinePostHog =
  "--host-resolver-rules=MAP us.i.posthog.com ~NOTFOUND, MAP *.posthog.com ~NOTFOUND";

import { createPostHogAnalytics } from "./posthog.ts";

export function startupAnalytics() {
  const posthogKey = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  if (__DEV__ && !posthogKey) {
    const development = require("../../development.ts") as typeof import("../../development.ts");
    return development.createDevelopmentAnalytics();
  }
  if (!posthogKey) {
    throw new Error("Set EXPO_PUBLIC_POSTHOG_KEY when building the production mobile app.");
  }
  return createPostHogAnalytics(posthogKey);
}

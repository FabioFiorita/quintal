import { createAnalytics, declaredProperties } from "@hello/analytics/adapter";
import { PostHog } from "posthog-react-native";

class AnalyticsPostHog extends PostHog {
  // The SDK fetches remote config on startup. Hello only uses event ingestion.
  override reloadRemoteConfigAsync() {
    return Promise.resolve(undefined);
  }
}

export function createPostHogAnalytics(key: string) {
  const sdk = new AnalyticsPostHog(key, {
    host: "https://us.i.posthog.com",
    captureAppLifecycleEvents: false,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
    customAppProperties: {},
    disableRemoteFeatureFlags: true,
    disableSurveys: true,
    enableSessionReplay: false,
    errorTracking: { autocapture: false },
    setDefaultPersonProperties: false,
    persistence: "memory",
    personProfiles: "never",
    disableGeoip: true,
    flushAt: 1,
    before_send: (event) => {
      const properties = declaredProperties(event.event, event.properties);
      if (!properties) return null;
      return {
        event: event.event,
        timestamp: event.timestamp,
        uuid: event.uuid,
        properties: { ...properties, $geoip_disable: true, $process_person_profile: false },
      };
    },
  });
  return createAnalytics(({ event, properties }) => sdk.capture(event, properties));
}

import { PostHog } from "posthog-react-native";
import { createErrorReporting } from "@quintal/integrations/mobile";

const keptProperties = new Set([
  "$exception_list",
  "$exception_level",
  "$os",
  "$os_version",
  "$app_version",
  "$app_build",
  "where",
  "fatal",
]);

class ExceptionOnlyPostHog extends PostHog {
  override reloadRemoteConfigAsync() {
    return Promise.resolve(undefined);
  }
}

export function createPostHogErrorReporting(key: string) {
  const sdk = new ExceptionOnlyPostHog(key, {
    host: "https://us.i.posthog.com",
    captureAppLifecycleEvents: false,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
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
      if (event.event !== "$exception") return null;
      return {
        event: event.event,
        timestamp: event.timestamp,
        uuid: event.uuid,
        properties: {
          ...Object.fromEntries(
            Object.entries(event.properties ?? {}).filter(([name]) => keptProperties.has(name)),
          ),
          $geoip_disable: true,
          $process_person_profile: false,
        },
      };
    },
  });
  return createErrorReporting(({ error, where, fatal }) =>
    sdk.captureException(error, { where, fatal }),
  );
}

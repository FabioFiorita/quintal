import { safeErrorProperty } from "../error-reporting/exceptions.ts";
import { PostHog } from "posthog-react-native";
import type { ZodObject } from "zod";
import { declaredProperties } from "../analytics/declared-properties.ts";
import { createErrorReporting } from "../error-reporting/reports.ts";
import { errorContextSchema, type ErrorReporting } from "./error-reporting.ts";

export interface PostHogProject {
  readonly key: string;
  readonly host: string;
}

export interface DeviceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type EventProperties = NonNullable<Parameters<PostHog["capture"]>[1]>;

class WithoutRemoteConfigPostHog extends PostHog {
  override reloadRemoteConfigAsync() {
    return Promise.resolve(undefined);
  }
}

export function createPostHogAnalytics<
  Entry extends { event: string; properties: EventProperties },
  Analytics,
>(
  createAnalytics: (record: (entry: Entry) => void) => Analytics,
  { key, host }: PostHogProject,
  eventSchemas: Readonly<Record<Entry["event"], ZodObject>>,
  deviceStorage: DeviceStorage,
): Analytics {
  const sdk = new WithoutRemoteConfigPostHog(key, {
    host,
    captureAppLifecycleEvents: false,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
    customAppProperties: ({ $app_version = null, $app_build = null }) => ({
      $app_version,
      $app_build,
    }),
    disableRemoteFeatureFlags: true,
    disableSurveys: true,
    enableSessionReplay: false,
    errorTracking: { autocapture: false },
    setDefaultPersonProperties: false,
    persistence: "file",
    customStorage: deviceStorage,
    personProfiles: "never",
    disableGeoip: true,
    flushAt: 1,
    before_send: (event) => {
      const properties = declaredProperties(eventSchemas, event.event, event.properties);
      if (!properties) return null;
      return {
        event: event.event,
        timestamp: event.timestamp,
        uuid: event.uuid,
        properties: {
          ...properties,
          app: "phone",
          $app_version: event.properties?.["$app_version"] ?? null,
          $app_build: event.properties?.["$app_build"] ?? null,
          $geoip_disable: true,
        },
      };
    },
  });
  return createAnalytics(({ event, properties }) => sdk.capture(event, properties));
}

const keptErrorProperties = new Set([
  "$exception_list",
  "$exception_level",
  "$os",
  "$os_version",
  "$app_version",
  "$app_build",
  "where",
  "fatal",
]);

export function createPostHogErrorReporting({ key, host }: PostHogProject): ErrorReporting {
  const sdk = new WithoutRemoteConfigPostHog(key, {
    host,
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
            Object.entries(event.properties ?? {})
              .filter(([name]) => keptErrorProperties.has(name))
              .map(safeErrorProperty),
          ),
          $geoip_disable: true,
        },
      };
    },
  });
  return createErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
    sdk.captureException(error, { where, fatal }),
  );
}

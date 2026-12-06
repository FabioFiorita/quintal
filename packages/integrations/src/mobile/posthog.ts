import { PostHog } from "posthog-react-native";
import type { ZodObject } from "zod";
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

type EventProperties = NonNullable<Parameters<PostHog["capture"]>[1]>;

class WithoutRemoteConfigPostHog extends PostHog {
  override reloadRemoteConfigAsync() {
    return Promise.resolve(undefined);
  }
}

function declaredProperties(
  eventSchemas: Readonly<Record<string, ZodObject>>,
  event: string,
  properties: unknown,
) {
  if (!Object.hasOwn(eventSchemas, event)) return;
  const schema = eventSchemas[event];
  const result = schema?.safeParse(properties);
  if (!schema || !result?.success) return;
  const parsed: Record<string, unknown> = result.data;
  return Object.fromEntries(
    Object.keys(schema.shape)
      .filter((name) => Object.hasOwn(parsed, name))
      .map((name) => [name, parsed[name]]),
  );
}

export function createPostHogAnalytics<
  Entry extends { event: string; properties: EventProperties },
  Analytics,
>(
  createAnalytics: (record: (entry: Entry) => void) => Analytics,
  { key, host }: PostHogProject,
  eventSchemas: Readonly<Record<Entry["event"], ZodObject>>,
  deviceStorage: DeviceStorage,
): { analytics: Analytics; anonymousId: () => Promise<string> } {
  const sdk = new WithoutRemoteConfigPostHog(key, {
    host,
    captureAppLifecycleEvents: false,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
    customAppProperties: {},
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
        properties: { ...properties, $geoip_disable: true, $process_person_profile: false },
      };
    },
  });
  return {
    analytics: createAnalytics(({ event, properties }) => sdk.capture(event, properties)),
    anonymousId: async () => {
      await sdk.ready();
      return sdk.getDistinctId();
    },
  };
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
            Object.entries(event.properties ?? {}).filter(([name]) =>
              keptErrorProperties.has(name),
            ),
          ),
          $geoip_disable: true,
          $process_person_profile: false,
        },
      };
    },
  });
  return createErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
    sdk.captureException(error, { where, fatal }),
  );
}

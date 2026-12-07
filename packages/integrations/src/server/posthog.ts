import { PostHog } from "posthog-node";
import { createErrorReporting } from "../error-reporting/reports.ts";
import { withoutAddressQueries } from "../error-reporting/addresses.ts";
import { serverErrorContextSchema, type ServerErrorReporting } from "./error-reporting.ts";
import { createLocalServerErrorReporting } from "./local.ts";

export interface ServerPostHogOptions {
  readonly host?: string;
  readonly waitUntil: (work: Promise<unknown>) => void;
  readonly fetch?: typeof fetch;
}

const keptProperties = new Set([
  "$exception_list",
  "$exception_level",
  "$lib",
  "$lib_version",
  "where",
  "task",
]);

export function createPostHogServerErrorReporting(
  key: string,
  { host = "https://us.i.posthog.com", waitUntil, fetch: send = fetch }: ServerPostHogOptions,
): ServerErrorReporting {
  const sdk = new PostHog(key, {
    host,
    flushAt: 1,
    flushInterval: 0,
    disableGeoip: true,
    enableExceptionAutocapture: false,
    enableLocalEvaluation: false,
    fetch: (url, options) => send(url, options),
    beforeSend: (event) => {
      if (event.event !== "$exception") return null;
      return {
        ...event,
        properties: {
          ...Object.fromEntries(
            Object.entries(event.properties ?? {})
              .filter(([name]) => keptProperties.has(name))
              .map(([name, value]) => [
                name,
                name === "$exception_list" ? withoutAddressQueries(value) : value,
              ]),
          ),
          $geoip_disable: true,
        },
        options: { ...event.options, process_person_profile: false },
      };
    },
  });
  return createErrorReporting(serverErrorContextSchema, ({ error, where, task }) =>
    waitUntil(
      sdk
        .captureExceptionImmediate(error, { properties: { where, task } })
        .catch((failure: unknown) => console.error("Couldn't send an error report", failure)),
    ),
  );
}

export function startServerErrorReporting(
  key: string | undefined,
  waitUntil: (work: Promise<unknown>) => void,
): ServerErrorReporting {
  if (key?.trim()) return createPostHogServerErrorReporting(key.trim(), { waitUntil });
  return createLocalServerErrorReporting().reporting;
}

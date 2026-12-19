import type { CapshugClient } from "@capshug/client";
import type { WidgetSource } from "@quintal/apple";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import type { QueryClient } from "@tanstack/react-query";
import { onScheduleChange } from "../reminders/schedule-changes.ts";

export interface WidgetSourceOptions extends Pick<WidgetSource, "server" | "ready"> {
  client: CapshugClient;
  queryClient: QueryClient;
  reporting: ErrorReporting;
}

export function doseWidgetSource({
  client,
  queryClient,
  reporting,
  ...options
}: WidgetSourceOptions): WidgetSource {
  return {
    ...options,
    snapshot: () => client.widgetSnapshot(),
    onChange: (refresh) => onScheduleChange(client, queryClient, refresh),
    report: (error) => reporting.report(error, { where: "app", fatal: false }),
  };
}

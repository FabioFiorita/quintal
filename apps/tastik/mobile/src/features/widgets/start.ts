import { keepAppleWidgetsCurrent } from "@quintal/apple/mobile";
import type { WidgetSource } from "@quintal/apple";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import { onListsChange, type TastikClient } from "@tastik/client";
import type { QueryClient } from "@tanstack/react-query";
import appGroup from "../../../app-group.json";
import { appShortcuts } from "./shortcuts.ts";

export function startWidgets({
  client,
  queryClient,
  reporting,
  ...options
}: Pick<WidgetSource, "server" | "ready"> & {
  client: TastikClient;
  queryClient: QueryClient;
  reporting: ErrorReporting;
}) {
  keepAppleWidgetsCurrent(
    {
      ...options,
      snapshot: () => client.widgetSnapshot(),
      onChange: (refresh) => onListsChange(client, queryClient, refresh),
      report: (error) => reporting.report(error, { where: "app", fatal: false }),
    },
    { appGroup: appGroup.id, shortcuts: appShortcuts },
  );
}

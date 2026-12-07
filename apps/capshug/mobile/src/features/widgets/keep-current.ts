import { endsSession, type CapshugClient } from "@capshug/client";
import { isTransient } from "@quintal/api/client";
import type { WidgetShelf } from "@quintal/apple";
import type { ErrorReporting } from "@quintal/integrations/mobile";
import type { QueryClient } from "@tanstack/react-query";

export function keepWidgetsCurrent({
  shelf,
  client,
  queryClient,
  server,
  ready,
  reporting,
  appReturns,
}: {
  shelf: WidgetShelf;
  client: CapshugClient;
  queryClient: QueryClient;
  server: string | null;
  ready: Promise<unknown>;
  reporting: ErrorReporting;
  appReturns: (onReturn: () => void) => () => void;
}) {
  let running: Promise<void> | null = null;
  let again = false;

  async function write() {
    try {
      await shelf.writeSnapshot({ server, snapshot: await client.widgetSnapshot() });
    } catch (error) {
      if (!endsSession(error)) throw error;
      await shelf.writeSnapshot(null);
    }
    await shelf.reloadWidgets();
  }

  async function writeUntilSettled() {
    await ready;
    do {
      again = false;
      await write().catch((error: unknown) => {
        if (!isTransient(error)) reporting.report(error, { where: "app", fatal: false });
      });
    } while (again);
  }

  function refresh() {
    if (running) {
      again = true;
      return running;
    }
    running = writeUntilSettled().finally(() => {
      running = null;
    });
    return running;
  }

  const stopChanges = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated") return;
    if (event.action.type === "success" || event.action.type === "error") void refresh();
  });
  const stopReturns = appReturns(() => void refresh());
  void refresh();
  return {
    refresh,
    stop() {
      stopChanges();
      stopReturns();
    },
  };
}

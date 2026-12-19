import { endsSession, isTransient } from "@quintal/api/client";
import type { WidgetShelf } from "./widgets.ts";

export interface WidgetSource {
  readonly server: string | null;
  readonly snapshot: () => Promise<unknown>;
  readonly onChange: (refresh: () => void) => () => void;
  readonly ready: Promise<unknown>;
  readonly report: (error: unknown) => void;
}

export function keepWidgetsCurrent({
  server,
  snapshot,
  onChange,
  ready,
  report,
  shelf,
  appReturns,
}: WidgetSource & {
  shelf: WidgetShelf;
  appReturns: (onReturn: () => void) => () => void;
}) {
  let running: Promise<void> | null = null;
  let again = false;

  async function write() {
    try {
      await shelf.writeSnapshot({ server, snapshot: await snapshot() });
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
        if (!isTransient(error)) report(error);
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

  const stopChanges = onChange(() => void refresh());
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

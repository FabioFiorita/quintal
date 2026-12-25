import { endsSession, keepCurrent } from "@quintal/api/client";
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
  shelf,
  ...options
}: WidgetSource & { shelf: WidgetShelf }) {
  return keepCurrent(
    async () => {
      try {
        await shelf.writeSnapshot({ server, snapshot: await snapshot() });
      } catch (error) {
        if (!endsSession(error)) throw error;
        await shelf.writeSnapshot(null);
      }
      await shelf.reloadWidgets();
    },
    { ...options, follow: [onChange] },
  );
}

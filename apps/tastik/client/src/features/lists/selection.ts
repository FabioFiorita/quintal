import type { Item } from "@tastik/contracts";
import { useState } from "react";

export function useSelection() {
  const [chosen, setChosen] = useState<ReadonlySet<string>>();
  return {
    selecting: chosen !== undefined,
    choose: (itemIds: readonly string[]) => setChosen(new Set(itemIds)),
    stop: () => setChosen(undefined),
    has: ({ id }: Item) => chosen?.has(id) === true,
    toggle: ({ id }: Item) => {
      const next = new Set(chosen);
      if (!next.delete(id)) next.add(id);
      setChosen(next);
    },
    among: (items: readonly Item[]) =>
      chosen && items.filter(({ id }) => chosen.has(id)).map(({ id }) => id),
  };
}

export type Selection = ReturnType<typeof useSelection>;

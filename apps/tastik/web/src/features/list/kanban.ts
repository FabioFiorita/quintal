import { stages, type Item, type MoveItem, type Stage } from "@tastik/contracts";

export type Columns = Record<Stage, string[]>;

export function boardColumns(items: readonly Item[]): Columns {
  const columns: Columns = { todo: [], doing: [], done: [] };
  for (const item of items) if (item.kind === "kanban") columns[item.stage].push(item.id);
  return columns;
}

function places(columns: Readonly<Record<string, readonly string[]>>) {
  const found = new Map<string, { stage: string; previous?: string; next?: string }>();
  for (const [stage, ids] of Object.entries(columns)) {
    ids.forEach((id, index) =>
      found.set(id, { stage, previous: ids[index - 1], next: ids[index + 1] }),
    );
  }
  return found;
}

export function movedCard(
  before: Columns,
  after: Readonly<Record<string, readonly string[]>>,
): { itemId: string; move: MoveItem } | undefined {
  const was = places(before);
  const now = places(after);
  const moved = (id: string) => {
    const from = was.get(id);
    const to = now.get(id);
    return !!from && !!to && from.previous !== to.previous && from.next !== to.next;
  };
  const changedStage = [...now].find(([id, to]) => was.get(id)?.stage !== to.stage);
  const itemId = changedStage?.[0] ?? [...now.keys()].find(moved);
  const place = itemId ? now.get(itemId) : undefined;
  const stage = stages.find((known) => known === place?.stage);
  if (!itemId || !place || !stage) return undefined;
  return { itemId, move: { before: place.next ?? null, stage } };
}

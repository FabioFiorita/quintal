import {
  itemFields,
  type Item,
  type ListDetail,
  type MoveItem,
  type UpdateItem,
} from "@tastik/contracts";

export function isDone(item: Item): boolean {
  return item.kind === "kanban" ? item.stage === "done" : item.done;
}

export function listTotal(items: readonly Item[]): number {
  return items.reduce((sum, item) => (item.kind === "calculator" ? sum + item.amount : sum), 0);
}

export function fieldsOutsideKind(kind: Item["kind"], input: UpdateItem): string[] {
  const allowed: readonly string[] = itemFields[kind];
  return (["done", "count", "step", "amount", "stage"] as const).filter(
    (field) => input[field] !== undefined && !allowed.includes(field),
  );
}

export function withChanges(item: Item, changes: UpdateItem): Item {
  const name = changes.name ?? item.name;
  switch (item.kind) {
    case "simple":
      return { ...item, name, done: changes.done ?? item.done };
    case "stepper":
      return {
        ...item,
        name,
        done: changes.done ?? item.done,
        count: changes.count ?? item.count,
        step: changes.step ?? item.step,
      };
    case "calculator":
      return {
        ...item,
        name,
        done: changes.done ?? item.done,
        amount: changes.amount ?? item.amount,
      };
    case "kanban":
      return { ...item, name, stage: changes.stage ?? item.stage };
  }
}

export function moved(items: readonly Item[], itemId: string, move: MoveItem): Item[] {
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return [...items];
  const placed = item.kind === "kanban" && move.stage ? { ...item, stage: move.stage } : item;
  const rest = items.filter((entry) => entry.id !== itemId);
  const index = move.before === null ? -1 : rest.findIndex((entry) => entry.id === move.before);
  if (index === -1) return [...rest, placed];
  return [...rest.slice(0, index), placed, ...rest.slice(index)];
}

export function counted(detail: ListDetail): ListDetail {
  return {
    ...detail,
    itemCount: detail.items.length,
    doneCount: detail.items.filter(isDone).length,
  };
}

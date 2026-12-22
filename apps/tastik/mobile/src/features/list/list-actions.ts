import { isDone, type BulkItems, type Item } from "@tastik/contracts";

export type ListAction = "completeAll" | "reopenAll" | "deleteCompleted" | "reverseSigns";

export const listActionChanges = {
  completeAll: { action: "complete" },
  reopenAll: { action: "reopen" },
  deleteCompleted: { action: "deleteCompleted" },
  reverseSigns: { action: "reverseSigns" },
} as const satisfies Record<ListAction, BulkItems>;

export function listActions(items: readonly Item[]): ListAction[] {
  const actions: ListAction[] = [];
  if (items.some((item) => !isDone(item))) actions.push("completeAll");
  if (items.some(isDone)) actions.push("reopenAll", "deleteCompleted");
  if (items.some((item) => item.kind === "calculator")) actions.push("reverseSigns");
  return actions;
}

export function toggled(selected: ReadonlySet<string>, itemId: string): Set<string> {
  const next = new Set(selected);
  if (next.has(itemId)) next.delete(itemId);
  else next.add(itemId);
  return next;
}

export function stillSelected(selected: ReadonlySet<string>, items: readonly Item[]): string[] {
  return items.filter((item) => selected.has(item.id)).map((item) => item.id);
}

export function reordered(shown: readonly string[], from: number, to: number): string[] {
  const rest = shown.filter((_, index) => index !== from);
  return [...rest.slice(0, to), ...shown.slice(from, from + 1), ...rest.slice(to)];
}

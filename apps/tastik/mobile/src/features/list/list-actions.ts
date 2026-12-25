import type { Item } from "@tastik/contracts";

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

import { isDone } from "./items.pure.ts";
import type { ItemSort, ListSort } from "./values.pure.ts";

interface Sortable {
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface ItemOrder {
  readonly showCompleted: boolean;
  readonly itemSort: { readonly by: ItemSort; readonly ascending: boolean };
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function compareNames(a: { readonly name: string }, b: { readonly name: string }) {
  return collator.compare(a.name, b.name);
}

export function nameKey(name: string) {
  return name.toLocaleLowerCase();
}

export function sameName(a: string, b: string) {
  return nameKey(a) === nameKey(b);
}

function ordered<Entry extends Sortable>(
  entries: readonly Entry[],
  by: ItemSort,
  ascending: boolean,
) {
  const sorted = [...entries];
  if (by === "name") sorted.sort(compareNames);
  if (by === "created") sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (by === "updated") sorted.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  return ascending ? sorted : sorted.reverse();
}

export function sortedLists<Entry extends Sortable>(
  lists: readonly Entry[],
  sort: { readonly by: ListSort; readonly ascending: boolean },
): Entry[] {
  return ordered(lists, sort.by, sort.ascending);
}

export function visibleItems<Entry extends Sortable & Parameters<typeof isDone>[0]>(
  items: readonly Entry[],
  { showCompleted, itemSort }: ItemOrder,
): Entry[] {
  const shown = showCompleted ? items : items.filter((item) => !isDone(item));
  return ordered(shown, itemSort.by, itemSort.ascending);
}

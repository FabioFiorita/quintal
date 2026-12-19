import { isDone } from "./items.pure.ts";

type SortField = "created" | "updated" | "name";

interface Sortable {
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface ItemOrder {
  readonly showCompleted: boolean;
  readonly itemSort: { readonly by: "manual" | SortField; readonly ascending: boolean };
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function compareNames(a: { readonly name: string }, b: { readonly name: string }) {
  return collator.compare(a.name, b.name);
}

function ordered<Entry extends Sortable>(
  entries: readonly Entry[],
  by: "manual" | SortField,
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
  sort: { readonly by: SortField; readonly ascending: boolean },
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

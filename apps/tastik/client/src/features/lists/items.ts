import {
  type BulkItems,
  type CreateItem,
  itemFields,
  newItemDefaults,
  versionedItemFields,
  type AccountPreferences,
  type Item,
  type ItemKind,
  type List,
  type ListDetail,
  type ListPreferences,
  type MoveItem,
  type Stage,
  type Tag,
  type UpdateItem,
} from "@tastik/contracts";

type Kanban = Extract<Item, { kind: "kanban" }>;
type Calculator = Extract<Item, { kind: "calculator" }>;

export function isDone(
  item: Pick<Kanban, "kind" | "stage"> | Pick<Exclude<Item, Kanban>, "kind" | "done">,
): boolean {
  return item.kind === "kanban" ? item.stage === "done" : item.done;
}

export function listTotal(
  items: readonly (
    | Pick<Calculator, "kind" | "done" | "amount">
    | Pick<Exclude<Item, Calculator>, "kind">
  )[],
): number {
  return items.reduce(
    (sum, item) => (item.kind === "calculator" && !item.done ? sum + item.amount : sum),
    0,
  );
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function ordered<Entry>(
  entries: readonly Entry[],
  ascending: boolean,
  compare: ((a: Entry, b: Entry) => number) | undefined,
) {
  const sorted = compare ? [...entries].sort(compare) : [...entries];
  return ascending ? sorted : sorted.reverse();
}

function byField(by: "created" | "updated" | "name") {
  return (a: { name: string; createdAt: string; updatedAt: string }, b: typeof a) => {
    if (by === "name") return collator.compare(a.name, b.name);
    return by === "created"
      ? a.createdAt.localeCompare(b.createdAt)
      : a.updatedAt.localeCompare(b.updatedAt);
  };
}

export function sortedLists(lists: readonly List[], sort: AccountPreferences["listSort"]) {
  return ordered(lists, sort.ascending, byField(sort.by));
}

export function visibleItems(items: readonly Item[], preferences: ListPreferences): Item[] {
  const { by, ascending } = preferences.itemSort;
  const shown = preferences.showCompleted ? items : items.filter((item) => !isDone(item));
  return ordered(shown, ascending, by === "manual" ? undefined : byField(by));
}

export interface ItemRecord {
  readonly id: string;
  readonly listId: string;
  readonly kind: ItemKind;
  readonly name: string;
  readonly notes: string;
  readonly url: string | null;
  readonly tagId: string | null;
  readonly addedBy: string | null;
  readonly version: number;
  readonly done: boolean | null;
  readonly count: number | null;
  readonly step: number | null;
  readonly amount: number | null;
  readonly stage: Stage | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function itemOf(record: ItemRecord): Item {
  const { id, listId, name, notes, url, tagId, addedBy, version, createdAt, updatedAt } = record;
  const base = { id, listId, name, notes, url, tagId, addedBy, version, createdAt, updatedAt };
  const done = record.done ?? false;
  switch (record.kind) {
    case "simple":
      return { ...base, kind: "simple", done };
    case "stepper":
      return {
        ...base,
        kind: "stepper",
        done,
        count: record.count ?? newItemDefaults.stepper.count,
        step: record.step ?? newItemDefaults.stepper.step,
      };
    case "calculator":
      return {
        ...base,
        kind: "calculator",
        done,
        amount: record.amount ?? newItemDefaults.calculator.amount,
      };
    case "kanban":
      return { ...base, kind: "kanban", stage: record.stage ?? newItemDefaults.kanban.stage };
  }
}

export function recordOf(item: Item, previous?: ItemRecord): ItemRecord {
  const kept = previous ?? { done: null, count: null, step: null, amount: null, stage: null };
  const { id, listId, kind, name, notes, url, tagId, addedBy, version, createdAt, updatedAt } =
    item;
  const base = {
    ...kept,
    id,
    listId,
    kind,
    name,
    notes,
    url,
    tagId,
    addedBy,
    version,
    createdAt,
    updatedAt,
  };
  switch (item.kind) {
    case "simple":
      return { ...base, done: item.done };
    case "stepper":
      return { ...base, done: item.done, count: item.count, step: item.step };
    case "calculator":
      return { ...base, done: item.done, amount: item.amount };
    case "kanban":
      return { ...base, stage: item.stage };
  }
}

export function convertedRecord(record: ItemRecord, kind: ItemKind): ItemRecord {
  if (record.kind === kind) return record;
  const filled = {
    ...record,
    count: record.count ?? newItemDefaults.stepper.count,
    step: record.step ?? newItemDefaults.stepper.step,
    amount: record.amount ?? newItemDefaults.calculator.amount,
  };
  if (kind === "kanban") {
    const kept = record.stage !== null && record.stage !== "done" ? record.stage : "todo";
    return { ...filled, kind, stage: record.done ? "done" : kept };
  }
  const done = record.kind === "kanban" ? record.stage === "done" : (record.done ?? false);
  return { ...filled, kind, done };
}

export function fieldsOutsideKind(kind: Item["kind"], input: UpdateItem): string[] {
  const allowed: readonly string[] = itemFields[kind];
  return (["done", "count", "step", "amount", "stage"] as const).filter(
    (field) => input[field] !== undefined && !allowed.includes(field),
  );
}

export function isEdit(changes: UpdateItem) {
  return versionedItemFields.some((field) => changes[field] !== undefined);
}

export function withKind(item: Item, kind: ItemKind | undefined): Item {
  if (kind === undefined || kind === item.kind) return item;
  return itemOf(convertedRecord(recordOf(item), kind));
}

export function withChanges(source: Item, changes: UpdateItem): Item {
  const converted = withKind(source, changes.kind);
  const name = changes.name ?? converted.name;
  const item = {
    ...converted,
    notes: changes.notes ?? converted.notes,
    url: changes.url === undefined ? converted.url : changes.url,
    tagId: changes.tagId === undefined ? converted.tagId : changes.tagId,
    version: isEdit(changes) ? source.version + 1 : source.version,
  };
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

export function newItem(
  list: Pick<List, "id" | "kind">,
  input: CreateItem,
  createdAt: string,
  addedBy: string | null,
): Item {
  const { id, kind: requested, name, ...fields } = input;
  const kind = requested ?? (list.kind === "multi" ? "simple" : list.kind);
  const base = {
    id,
    listId: list.id,
    name,
    notes: "",
    url: null,
    tagId: null,
    addedBy,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  };
  const item = withChanges({ ...base, kind, ...newItemDefaults[kind] } as Item, fields);
  return { ...item, version: 1 };
}

export function duplicatedItem(
  source: Item,
  id: string,
  createdAt: string,
  addedBy: string | null,
): Item {
  const copy = source.kind === "kanban" ? source : { ...source, done: false };
  return { ...copy, id, addedBy, version: 1, createdAt, updatedAt: createdAt };
}

export function withAddedItem(detail: ListDetail, item: Item, afterId?: string): ListDetail {
  if (detail.items.some((entry) => entry.id === item.id)) return withSavedItem(detail, item);
  const after = detail.items.findIndex((entry) => entry.id === afterId);
  const items =
    after === -1
      ? [...detail.items, item]
      : [...detail.items.slice(0, after + 1), item, ...detail.items.slice(after + 1)];
  return counted({ ...detail, items, updatedAt: item.updatedAt });
}

export function withSavedItem(detail: ListDetail, item: Item): ListDetail {
  if (!detail.items.some((entry) => entry.id === item.id)) return detail;
  return counted({
    ...detail,
    items: detail.items.map((entry) => (entry.id === item.id ? item : entry)),
    updatedAt: item.updatedAt,
  });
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

function ticked(item: Item, done: boolean): Item {
  if (item.kind !== "kanban") return item.done === done ? item : { ...item, done };
  if (done) return item.stage === "done" ? item : { ...item, stage: "done" };
  return item.stage === "done" ? { ...item, stage: "todo" } : item;
}

export function bulkChanged(items: readonly Item[], change: BulkItems, updatedAt?: string): Item[] {
  const chosen = (item: Item) =>
    !("itemIds" in change) || change.itemIds === undefined || change.itemIds.includes(item.id);
  const stamped = (before: Item, after: Item) =>
    after === before || updatedAt === undefined ? after : { ...after, updatedAt };
  switch (change.action) {
    case "complete":
    case "reopen":
      return items.map((item) =>
        chosen(item) ? stamped(item, ticked(item, change.action === "complete")) : item,
      );
    case "delete":
      return items.filter((item) => !chosen(item));
    case "tag":
      return items.map((item) =>
        chosen(item) && item.tagId !== change.tagId
          ? stamped(item, { ...item, tagId: change.tagId, version: item.version + 1 })
          : item,
      );
    case "deleteCompleted":
      return items.filter((item) => !isDone(item));
    case "reverseSigns":
      return items.map((item) =>
        item.kind === "calculator" && item.amount !== 0
          ? stamped(item, { ...item, amount: -item.amount, version: item.version + 1 })
          : item,
      );
  }
}

export interface TagSection {
  readonly tag: Tag | null;
  readonly items: readonly Item[];
}

export function tagSections(items: readonly Item[], tags: readonly Tag[]): TagSection[] {
  const byName = [...tags].sort((a, b) => collator.compare(a.name, b.name));
  const known = new Set(byName.map((tag) => tag.id));
  const sections: TagSection[] = byName
    .map((tag) => ({ tag, items: items.filter((item) => item.tagId === tag.id) }))
    .filter((section) => section.items.length > 0);
  const untagged = items.filter((item) => item.tagId === null || !known.has(item.tagId));
  return untagged.length > 0 ? [...sections, { tag: null, items: untagged }] : sections;
}

export function taggedWith(items: readonly Item[], tagId: string | undefined): Item[] {
  return tagId === undefined ? [...items] : items.filter((item) => item.tagId === tagId);
}

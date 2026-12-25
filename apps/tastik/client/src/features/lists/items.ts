import {
  bulkChanged,
  type BulkItems,
  changedRecord,
  compareNames,
  convertedRecord,
  isDone,
  isEdit,
  type Item,
  type ItemKind,
  itemOf,
  type ListDetail,
  type MoveItem,
  recordOf,
  type Tag,
  type UpdateItem,
} from "@tastik/contracts";

type ItemFields = {
  readonly [Field in Exclude<keyof UpdateItem, "version">]?: UpdateItem[Field] | null;
};

export function itemEdits<Fields extends ItemFields>(
  editing: Item,
  next: Fields,
): Partial<Fields> & Pick<UpdateItem, "version"> {
  const before: ItemFields = editing;
  const changes = Object.fromEntries(
    Object.entries(next).filter(([field, value]) => value !== before[field as keyof ItemFields]),
  ) as Partial<Fields>;
  return { ...changes, version: isEdit(changes) ? editing.version : undefined };
}

export function withKind(item: Item, kind: ItemKind): Item {
  return itemOf(convertedRecord(recordOf(item), kind));
}

export function withChanges(item: Item, changes: UpdateItem): Item {
  return itemOf(changedRecord(recordOf(item), changes));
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

export function placedBefore(items: readonly Item[], item: Item, before: string | null): Item[] {
  const index = items.findIndex((entry) => entry.id === before);
  if (index === -1) return [...items, item];
  return [...items.slice(0, index), item, ...items.slice(index)];
}

export function moved(items: readonly Item[], itemId: string, move: MoveItem): Item[] {
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return [...items];
  const placed = item.kind === "kanban" && move.stage ? { ...item, stage: move.stage } : item;
  return placedBefore(
    items.filter((entry) => entry.id !== itemId),
    placed,
    move.before,
  );
}

export function counted(detail: ListDetail): ListDetail {
  return {
    ...detail,
    itemCount: detail.items.length,
    doneCount: detail.items.filter(isDone).length,
  };
}

export function bulkChangedItems(
  items: readonly Item[],
  change: Exclude<BulkItems, { action: "undoAdd" }>,
): Item[] {
  if (change.action === "edit") {
    return items.map((item) => {
      const edit = change.edits.find((entry) => entry.id === item.id);
      return edit?.version === item.version ? withChanges(item, edit) : item;
    });
  }
  return items.flatMap((item) => {
    const record = recordOf(item);
    const next = bulkChanged(record, change);
    if (next === record) return [item];
    return next === undefined ? [] : [itemOf(next)];
  });
}

export interface TagSection {
  readonly tag: Tag | null;
  readonly items: readonly Item[];
}

export function tagSections(items: readonly Item[], tags: readonly Tag[]): TagSection[] {
  const byName = [...tags].sort(compareNames);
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

import type { Item, ItemChanges, ItemKind, ListKind, NewItem } from "@tastik/contracts";
import { itemFields, newItem, newItemKind } from "@tastik/contracts/rules";
import { ListsError, type ListRecord, type ListsContext } from "../model.pure.ts";

export function refuseFieldsOutside(kind: ItemKind, changes: ItemChanges) {
  const allowed: readonly string[] = itemFields[kind];
  const outside = (["done", "count", "step", "amount", "stage"] as const).some(
    (field) => changes[field] !== undefined && !allowed.includes(field),
  );
  if (outside) throw new ListsError("invalid_input");
}

export function kindIn(
  listKind: ListKind,
  requested: ItemKind | undefined,
  fields: ItemChanges,
): ItemKind {
  const kind = requested ?? newItemKind(listKind);
  if (listKind !== "multi" && kind !== listKind) throw new ListsError("item_kind_not_allowed");
  refuseFieldsOutside(kind, fields);
  return kind;
}

export function freshItems(
  context: ListsContext,
  { id: listId, kind: listKind }: ListRecord,
  items: NewItem[],
  createdAt: string,
): Item[] {
  return items.map(({ kind: requested, name, ...fields }) => {
    const kind = kindIn(listKind, requested, fields);
    const identity = { id: context.newId(), listId, kind, name, addedBy: context.accountId };
    return newItem({ ...identity, createdAt }, fields);
  });
}

import {
  ListsError,
  type Item,
  type ItemChanges,
  type ItemKind,
  type ItemRecord,
  type List,
  type ListKind,
  type ListRules,
  type ListsContext,
  type NewItem,
} from "../model.pure.ts";

export function itemOf(record: ItemRecord): Item {
  const { kind: _kind, done, count, step, amount, stage, ...base } = record;
  switch (record.kind) {
    case "simple":
      return { ...base, kind: "simple", done: done ?? false };
    case "stepper":
      return { ...base, kind: "stepper", done: done ?? false, count: count ?? 1, step: step ?? 1 };
    case "calculator":
      return {
        ...base,
        kind: "calculator",
        done: done ?? false,
        count: count ?? 1,
        amount: amount ?? 0,
      };
    case "kanban":
      return { ...base, kind: "kanban", stage: stage ?? "todo" };
  }
}

export function recordOf(item: Item, previous: ItemRecord): ItemRecord {
  const { id, listId, kind, name, notes, url, tagId, addedBy, version, createdAt, updatedAt } =
    item;
  const base = {
    ...previous,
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
      return { ...base, done: item.done, count: item.count, amount: item.amount };
    case "kanban":
      return { ...base, stage: item.stage };
  }
}

export function withChanges(source: Item, changes: ItemChanges): Item {
  const name = changes.name ?? source.name;
  const item = {
    ...source,
    notes: changes.notes ?? source.notes,
    url: changes.url === undefined ? source.url : changes.url,
    tagId: changes.tagId === undefined ? source.tagId : changes.tagId,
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
        count: changes.count ?? item.count,
        amount: changes.amount ?? item.amount,
      };
    case "kanban":
      return { ...item, name, stage: changes.stage ?? item.stage };
  }
}

export function convertedRecord(rules: ListRules, record: ItemRecord, kind: ItemKind): ItemRecord {
  if (record.kind === kind) return record;
  const filled = {
    ...record,
    count: record.count ?? rules.newItemDefaults.stepper.count,
    step: record.step ?? rules.newItemDefaults.stepper.step,
    amount: record.amount ?? rules.newItemDefaults.calculator.amount,
  };
  if (kind === "kanban") {
    const kept = record.stage !== null && record.stage !== "done" ? record.stage : "todo";
    return { ...filled, kind, stage: record.done ? "done" : kept };
  }
  const done = record.kind === "kanban" ? record.stage === "done" : (record.done ?? false);
  return { ...filled, kind, done };
}

export function refuseFieldsOutside(rules: ListRules, kind: ItemKind, changes: ItemChanges) {
  const allowed = rules.itemFields[kind];
  const outside = (["done", "count", "step", "amount", "stage"] as const).some(
    (field) => changes[field] !== undefined && !allowed.includes(field),
  );
  if (outside) throw new ListsError("invalid_input");
}

export function kindIn(
  rules: ListRules,
  listKind: ListKind,
  requested: ItemKind | undefined,
  fields: ItemChanges,
): ItemKind {
  const kind = requested ?? (listKind === "multi" ? "simple" : listKind);
  if (listKind !== "multi" && kind !== listKind) throw new ListsError("item_kind_not_allowed");
  refuseFieldsOutside(rules, kind, fields);
  return kind;
}

export function freshItem(
  context: ListsContext,
  identity: { id: string; listId: string; kind: ItemKind; name: string },
  fields: ItemChanges,
  createdAt: string,
): Item {
  const base = {
    ...identity,
    notes: "",
    url: null,
    tagId: null,
    addedBy: context.accountId,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  };
  return withChanges({ ...base, ...context.rules.newItemDefaults[identity.kind] } as Item, fields);
}

export function freshItems(context: ListsContext, list: List, items: NewItem[], createdAt: string) {
  return items.map(({ kind: requested, name, ...fields }) =>
    freshItem(
      context,
      {
        id: context.newId(),
        listId: list.id,
        kind: kindIn(context.rules, list.kind, requested, fields),
        name,
      },
      fields,
      createdAt,
    ),
  );
}

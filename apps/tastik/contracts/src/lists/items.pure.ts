import type { BulkItems, Item, UpdateItem } from "./schemas.ts";
import type { Stage } from "./stages.pure.ts";
import {
  newItemDefaults,
  versionedItemFields,
  type ItemKind,
  type ListKind,
} from "./values.pure.ts";

export type ItemValues =
  | { readonly kind: "simple"; readonly done: boolean }
  | {
      readonly kind: "stepper";
      readonly done: boolean;
      readonly count: number;
      readonly step: number;
    }
  | {
      readonly kind: "calculator";
      readonly done: boolean;
      readonly count: number;
      readonly amount: number;
    }
  | { readonly kind: "kanban"; readonly stage: Stage };

export interface ItemRecord extends Omit<Extract<Item, { kind: "simple" }>, "kind" | "done"> {
  readonly kind: ItemKind;
  readonly done: boolean | null;
  readonly count: number | null;
  readonly step: number | null;
  readonly amount: number | null;
  readonly stage: Stage | null;
}

type OwnedByKinds = "done" | "count" | "step" | "amount" | "stage";

export type ItemChanges = Omit<UpdateItem, "kind" | "version">;

interface Progress {
  readonly kind: ItemKind;
  readonly done?: boolean | null | undefined;
  readonly stage?: Stage | null | undefined;
}
interface Price {
  readonly amount: number;
  readonly count?: number | undefined;
}
type Cost = Price & { readonly kind: "calculator"; readonly done: boolean };
type NotCost = { readonly kind: "simple" | "stepper" | "kanban" };

export function isDone(item: Progress): boolean {
  return item.kind === "kanban" ? item.stage === "done" : item.done === true;
}

export function costOf({ amount, count = 1 }: Price): number {
  return amount * count;
}

export function listTotal(items: readonly (Cost | NotCost)[]): number {
  return items.reduce(
    (sum, item) => (item.kind === "calculator" && !item.done ? sum + costOf(item) : sum),
    0,
  );
}

export function hasTotal(list: {
  readonly showTotal: boolean;
  readonly items: readonly { readonly kind: ItemKind }[];
}): boolean {
  return list.showTotal && list.items.some(({ kind }) => kind === "calculator");
}

export function tickedTotal(items: readonly (Cost | NotCost)[]): number | undefined {
  const ticked = items.filter((item) => item.kind === "calculator").filter((item) => item.done);
  return ticked.length === 0 ? undefined : ticked.reduce((sum, item) => sum + costOf(item), 0);
}

export function itemOf(record: ItemRecord): Item {
  const { kind, done: ticked, count, step, amount, stage, ...base } = record;
  const { stepper, calculator, kanban } = newItemDefaults;
  const done = ticked ?? false;
  switch (kind) {
    case "simple":
      return { ...base, kind, done };
    case "stepper":
      return { ...base, kind, done, count: count ?? stepper.count, step: step ?? stepper.step };
    case "calculator":
      return {
        ...base,
        kind,
        done,
        count: count ?? calculator.count,
        amount: amount ?? calculator.amount,
      };
    case "kanban":
      return { ...base, kind, stage: stage ?? kanban.stage };
  }
}

export function recordOf(
  item: Omit<ItemRecord, OwnedByKinds> & Partial<Pick<ItemRecord, OwnedByKinds>>,
): ItemRecord {
  return { done: null, count: null, step: null, amount: null, stage: null, ...item };
}

export function newItemKind(listKind: ListKind): ItemKind {
  return listKind === "multi" ? "simple" : listKind;
}

export function newItem(
  identity: Pick<ItemRecord, "id" | "listId" | "kind" | "name" | "addedBy" | "createdAt">,
  fields: ItemChanges,
): Item {
  const blank = { notes: "", url: null, tagId: null, updatedAt: identity.createdAt };
  const record = recordOf({ ...identity, ...blank, ...newItemDefaults[identity.kind], version: 1 });
  return itemOf({ ...record, ...mentioned(fields) });
}

export function duplicatedItem(
  source: Item,
  copy: Pick<Item, "id" | "addedBy" | "createdAt">,
): Item {
  const unticked = source.kind === "kanban" ? source : { ...source, done: false };
  return { ...unticked, ...copy, version: 1, updatedAt: copy.createdAt };
}

function mentioned<Changes extends object>(changes: Changes) {
  return Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)) as {
    [Field in keyof Changes]?: Exclude<Changes[Field], undefined>;
  };
}

export function isEdit(changes: { readonly [Field in keyof UpdateItem]?: unknown }) {
  return versionedItemFields.some((field) => changes[field] !== undefined);
}

export function convertedRecord(record: ItemRecord, kind: ItemKind): ItemRecord {
  if (record.kind === kind) return record;
  const done = isDone(record);
  if (kind !== "kanban") return { ...record, kind, done };
  const kept = record.stage === "done" ? null : record.stage;
  return { ...record, kind, stage: done ? "done" : (kept ?? newItemDefaults.kanban.stage) };
}

export function changedRecord(record: ItemRecord, changes: UpdateItem): ItemRecord {
  const { kind = record.kind, version: _version, ...fields } = changes;
  const version = isEdit(changes) ? record.version + 1 : record.version;
  return { ...convertedRecord(record, kind), ...mentioned(fields), version };
}

function tickedRecord(record: ItemRecord, done: boolean): ItemRecord {
  if (isDone(record) === done) return record;
  return record.kind === "kanban"
    ? { ...record, stage: done ? "done" : "todo" }
    : { ...record, done };
}

export type BulkRule = Exclude<BulkItems, { action: "undoAdd" | "edit" }>;

export function bulkChanged(record: ItemRecord, change: BulkRule): ItemRecord | undefined {
  if ("itemIds" in change && change.itemIds && !change.itemIds.includes(record.id)) return record;
  switch (change.action) {
    case "complete":
    case "reopen":
      return tickedRecord(record, change.action === "complete");
    case "tag":
      return record.tagId === change.tagId
        ? record
        : changedRecord(record, { tagId: change.tagId });
    case "reverseSigns":
      return record.kind === "calculator" && record.amount
        ? changedRecord(record, { amount: -record.amount })
        : record;
    case "delete":
      return undefined;
    case "deleteCompleted":
      return isDone(record) ? undefined : record;
  }
}

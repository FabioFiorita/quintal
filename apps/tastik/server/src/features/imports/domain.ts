import {
  ListsError,
  type ItemRecord,
  type List,
  type ListColor,
  type ListIcon,
  type ListKind,
  type ListPreferences,
  type Stage,
  type Tag,
} from "../lists/domain.ts";

export interface V4ImportReceipt {
  importedAt: string;
  listsCount: number;
  itemsCount: number;
  tagsCount: number;
  clampedStepperCount: number;
}

interface PlannedItemBase {
  name: string;
  notes: string;
  url: string | null;
  tag: number | null;
  createdAt: string;
  updatedAt: string;
}

export type PlannedItem =
  | (PlannedItemBase & { kind: "simple"; done: boolean })
  | (PlannedItemBase & { kind: "stepper"; done: boolean; count: number; step: number })
  | (PlannedItemBase & { kind: "calculator"; done: boolean; amount: number })
  | (PlannedItemBase & { kind: "kanban"; stage: Stage });

export interface PlannedList {
  archived?: boolean;
  name: string;
  kind: ListKind;
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
  showTotal: boolean;
  preferences: ListPreferences;
  tags: string[];
  items: PlannedItem[];
  createdAt: string;
  updatedAt: string;
}

export interface V4ImportPlan {
  lists: PlannedList[];
  counts: Omit<V4ImportReceipt, "importedAt">;
}

export interface ImportedList {
  archived?: boolean;
  list: List;
  preferences: ListPreferences;
  tags: Tag[];
  records: ItemRecord[];
}

export interface ImportStore {
  activeLists(accountId: string): Promise<string[]>;
  setActiveLists(accountId: string, listIds: string[]): Promise<boolean>;
  receipt(accountId: string): Promise<V4ImportReceipt | undefined>;
  countLists(ownerId: string): Promise<number>;
  saveImport(
    accountId: string,
    receipt: V4ImportReceipt,
    lists: ImportedList[],
  ): Promise<"saved" | "already_imported">;
}

export interface ImportsContext {
  store: ImportStore;
  accountId: string;
  limits: { listsPerAccount: number };
  now(): string;
  newId(): string;
}

function recordOf(
  item: PlannedItem,
  identity: { id: string; listId: string; tagId: string | null; addedBy: string },
): ItemRecord {
  const { tag: _tag, ...fields } = item;
  const empty = { done: null, count: null, step: null, amount: null, stage: null };
  return { ...empty, ...fields, ...identity, version: 1 };
}

function importedList(context: ImportsContext, planned: PlannedList): ImportedList {
  const { archived = false, preferences, tags: tagNames, items, ...settings } = planned;
  const list: List = { ...settings, id: context.newId() };
  const tags = tagNames.map((name) => ({ id: context.newId(), name }));
  const records = items.map((item) =>
    recordOf(item, {
      id: context.newId(),
      listId: list.id,
      tagId: item.tag === null ? null : (tags[item.tag]?.id ?? null),
      addedBy: context.accountId,
    }),
  );
  return { archived, list, preferences, tags, records };
}

export async function v4ImportReceipt(context: ImportsContext) {
  return (await context.store.receipt(context.accountId)) ?? null;
}

async function firstReceipt(context: ImportsContext) {
  const receipt = await context.store.receipt(context.accountId);
  if (!receipt) throw new Error("The account's v4 import receipt is missing.");
  return { ...receipt, alreadyImported: true };
}

export async function importV4(context: ImportsContext, plan: V4ImportPlan) {
  const { store, accountId } = context;
  if (await store.receipt(accountId)) return firstReceipt(context);
  const owned = await store.countLists(accountId);
  if (owned + plan.lists.length > context.limits.listsPerAccount) {
    throw new ListsError("list_limit_reached");
  }
  const receipt = { importedAt: context.now(), ...plan.counts };
  const lists = plan.lists.map((planned) => importedList(context, planned));
  if ((await store.saveImport(accountId, receipt, lists)) === "already_imported") {
    return firstReceipt(context);
  }
  return { ...receipt, alreadyImported: false };
}

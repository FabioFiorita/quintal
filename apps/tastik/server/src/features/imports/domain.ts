import type {
  ImportedList,
  ItemRecord,
  ListPreferences,
  Tag,
  V4ImportPlan,
  V4ImportReceipt,
} from "@tastik/contracts";
import { recordOf } from "@tastik/contracts/rules";
import { ListsError, type ListRecord } from "../lists/domain.ts";

export interface ImportedRows {
  archived?: boolean;
  list: ListRecord;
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
    lists: ImportedRows[],
  ): Promise<"saved" | "already_imported">;
}

export interface ImportsContext {
  store: ImportStore;
  accountId: string;
  limits: { listsPerAccount: number };
  now(): string;
  newId(): string;
}

function importedRows(context: ImportsContext, planned: ImportedList): ImportedRows {
  const { archived = false, preferences, tags: tagNames, items, ...settings } = planned;
  const list: ListRecord = { ...settings, id: context.newId() };
  const tags = tagNames.map((name) => ({ id: context.newId(), name }));
  const records = items.map(({ tag, ...item }) =>
    recordOf({
      ...item,
      id: context.newId(),
      listId: list.id,
      tagId: tag === null ? null : (tags[tag]?.id ?? null),
      addedBy: context.accountId,
      version: 1,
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
  const lists = plan.lists.map((planned) => importedRows(context, planned));
  if ((await store.saveImport(accountId, receipt, lists)) === "already_imported") {
    return firstReceipt(context);
  }
  return { ...receipt, alreadyImported: false };
}

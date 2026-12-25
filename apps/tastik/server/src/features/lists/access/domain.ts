import { SubscriptionsError } from "@quintal/subscriptions/contracts/rules";
import type { BulkItems, ListDetail, ListKind, UpdateList } from "@tastik/contracts";
import { isDone, isV4FreeKind, newListPreferences, summaryOf } from "@tastik/contracts/rules";
import { attachmentOf } from "../../attachments/domain.ts";
import { ListsError, type ListsContext } from "../model.pure.ts";

export async function accessibleList({ store, accountId }: ListsContext, listId: string) {
  const list = await store.list(accountId, listId);
  if (!list) throw new ListsError("list_not_found");
  return list;
}

async function listOwner({ store, accountId }: ListsContext, listId: string) {
  const ownerId = await store.listOwner(accountId, listId);
  if (ownerId === undefined) throw new ListsError("list_not_found");
  return ownerId;
}

function planEnded({ accountId }: ListsContext, ownerId: string) {
  return ownerId === accountId
    ? new SubscriptionsError("subscription_required")
    : new ListsError("owner_subscription_required");
}

export async function requireOwnerPlan(context: ListsContext, ownerId: string) {
  if (!(await context.isSubscribed(ownerId))) throw planEnded(context, ownerId);
}

export async function requireListPlan(context: ListsContext, listId: string) {
  await requireOwnerPlan(context, await listOwner(context, listId));
}

export async function contextToCreate(
  context: ListsContext,
  kind: ListKind,
): Promise<ListsContext> {
  const { store, accountId } = context;
  if (await context.isSubscribed(accountId)) return context;
  if (!isV4FreeKind(kind)) throw planEnded(context, accountId);
  return { ...context, store: await store.forV4Owner(accountId, undefined, false) };
}

export type ListChangeAccess = "edit" | "reduce" | "paid";

export function accessToUpdate({ kind }: UpdateList): ListChangeAccess {
  return kind && !isV4FreeKind(kind) ? "paid" : "edit";
}

export function accessToBulkChange({ action }: BulkItems): ListChangeAccess {
  return action === "delete" || action === "deleteCompleted" ? "reduce" : "edit";
}

export async function contextToChange(
  context: ListsContext,
  listId: string,
  access: ListChangeAccess,
): Promise<ListsContext> {
  const { store, accountId } = context;
  const ownerId = await listOwner(context, listId);
  if (await context.isSubscribed(ownerId)) return context;
  if (access === "paid" || ownerId !== accountId) throw planEnded(context, ownerId);
  return { ...context, store: await store.forV4Owner(accountId, listId, access === "reduce") };
}

export async function ownersList(context: ListsContext, listId: string) {
  const list = await accessibleList(context, listId);
  if (list.role !== "owner") throw new ListsError("forbidden");
  return list;
}

export async function accessibleRecords({ store, accountId }: ListsContext, listId: string) {
  const found = await store.listRecords(accountId, listId);
  if (!found) throw new ListsError("list_not_found");
  return found;
}

export async function getList(context: ListsContext, listId: string): Promise<ListDetail> {
  const detail = await context.store.listDetail(context.accountId, listId);
  if (!detail) throw new ListsError("list_not_found");
  const { list, items, tags, attachments, preferences, members } = detail;
  return {
    ...list,
    itemCount: items.length,
    doneCount: items.filter(isDone).length,
    items,
    tags,
    attachments: attachments.map(attachmentOf),
    preferences: preferences ?? newListPreferences,
    members,
  };
}

export async function listSummary(context: ListsContext, listId: string) {
  return summaryOf(await getList(context, listId));
}

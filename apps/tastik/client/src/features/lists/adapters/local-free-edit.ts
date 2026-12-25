import { eligibleV4Import, isV4FreeKind, v4FreeLimits } from "@tastik/contracts";
import { TastikApiError } from "../../../product.ts";
import type { LocalTables } from "./local-world.ts";

export interface FreeEdit {
  readonly accountId: string;
  readonly listId: string | undefined;
  readonly reducing: boolean;
}

export function freeEditAllowed(
  tables: LocalTables,
  { accountId, listId, reducing }: FreeEdit,
  adding?: "item" | "tag",
) {
  if (!eligibleV4Import(tables.v4Imports.get(accountId))) return false;
  const active = new Set(
    tables.v4ActiveLists.filter((row) => row.accountId === accountId).map((row) => row.listId),
  );
  const list = tables.lists.find((row) => row.id === listId && row.ownerId === accountId);
  const selected =
    listId === undefined
      ? active.size < v4FreeLimits.lists
      : list !== undefined && isV4FreeKind(list.kind) && active.has(listId);
  if (!selected || reducing) return selected;
  const items = tables.items.filter((item) => active.has(item.listId)).length;
  const tags = tables.tags.filter((tag) => tag.listId === listId).length;
  return (
    items + Number(adding === "item") <= v4FreeLimits.items &&
    tags + Number(adding === "tag") <= v4FreeLimits.tags
  );
}

export function requireFreeEdit(tables: LocalTables, edit: FreeEdit, adding?: "item" | "tag") {
  if (!freeEditAllowed(tables, edit, adding))
    throw new TastikApiError(402, { error: "subscription_required" });
}

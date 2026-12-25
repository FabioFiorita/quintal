import { isDone, type BulkItems, type Item } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { bulkChangedItems, counted } from "./items.ts";
import {
  changeCachedList,
  isLastChangeTo,
  itemChange,
  refreshListLater,
  settleListChange,
} from "./keys.ts";

export const listActionChanges = {
  completeAll: { action: "complete" },
  reopenAll: { action: "reopen" },
  deleteCompleted: { action: "deleteCompleted" },
  reverseSigns: { action: "reverseSigns" },
} as const satisfies Record<string, BulkItems>;

export type ListAction = keyof typeof listActionChanges;

export function listActions(items: readonly Item[]): ListAction[] {
  const actions: ListAction[] = [];
  if (items.some((item) => !isDone(item))) actions.push("completeAll");
  if (items.some(isDone)) actions.push("reopenAll", "deleteCompleted");
  if (items.some((item) => item.kind === "calculator")) actions.push("reverseSigns");
  return actions;
}

export interface BulkItemsVariables {
  readonly listId: string;
  readonly change: BulkItems;
}

export function bulkItemsMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, change }: BulkItemsVariables) => client.bulkItems(listId, change),
    onMutate: ({ listId, change }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        change.action === "undoAdd"
          ? detail
          : counted({ ...detail, items: bulkChangedItems(detail.items, change) }),
      ),
    onSuccess: (detail, { listId, change }, before, { client: queryClient }) => {
      if (isLastChangeTo(queryClient, listId)) {
        settleListChange(queryClient, listId, before, () => detail);
      } else if (change.action === "undoAdd") refreshListLater(queryClient, listId);
    },
  });
}

export const useBulkItems = tastik.change(bulkItemsMutationOptions);

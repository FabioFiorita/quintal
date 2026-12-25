import type { BulkItems } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { bulkChanged, counted } from "./items.ts";
import {
  changeCachedList,
  isLastChangeTo,
  itemChange,
  refreshListLater,
  settleListChange,
  undoListChange,
} from "./keys.ts";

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
          : counted({ ...detail, items: bulkChanged(detail.items, change) }),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (detail, { listId, change }, before, { client: queryClient }) => {
      if (isLastChangeTo(queryClient, listId)) {
        settleListChange(queryClient, listId, before, () => detail);
      } else if (change.action === "undoAdd") refreshListLater(queryClient, listId);
    },
  });
}

export const useBulkItems = tastik.change(bulkItemsMutationOptions);

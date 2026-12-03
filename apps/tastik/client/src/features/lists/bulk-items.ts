import type { BulkItems } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { bulkChanged, counted } from "./items.ts";
import { changeCachedList, itemChange, refreshAfterItemChange, restoreCachedList } from "./keys.ts";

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
        counted({ ...detail, items: bulkChanged(detail.items, change) }),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_detail, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function useBulkItems() {
  return useMutation(bulkItemsMutationOptions(useTastikClient()));
}

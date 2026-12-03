import type { DuplicateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { itemChange, refreshAfterItemChange } from "./keys.ts";

export interface DuplicateItemVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly copy: DuplicateItem;
}

export function duplicateItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, itemId, copy }: DuplicateItemVariables) =>
      client.duplicateItem(listId, itemId, copy),
    onSettled: async (_item, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function useDuplicateItem() {
  return useMutation(duplicateItemMutationOptions(useTastikClient()));
}

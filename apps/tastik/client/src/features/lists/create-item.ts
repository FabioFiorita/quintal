import type { CreateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshLists } from "./keys.ts";

export interface CreateItemVariables {
  readonly listId: string;
  readonly item: CreateItem;
}

export function createItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ listId, item }: CreateItemVariables) => client.createItem(listId, item),
    onSuccess: async (_item, _variables, _result, { client: queryClient }) =>
      refreshLists(queryClient),
  });
}

export function useCreateItem() {
  return useMutation(createItemMutationOptions(useTastikClient()));
}

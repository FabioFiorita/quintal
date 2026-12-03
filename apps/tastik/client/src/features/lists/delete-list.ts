import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, listKey, refreshLists } from "./keys.ts";

export function deleteListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: (listId: string) => client.deleteList(listId),
    onSuccess: async (_nothing, listId, _result, { client: queryClient }) => {
      queryClient.removeQueries({ queryKey: listKey(listId), exact: true });
      await refreshLists(queryClient);
    },
  });
}

export function useDeleteList() {
  return useMutation(deleteListMutationOptions(useTastikClient()));
}

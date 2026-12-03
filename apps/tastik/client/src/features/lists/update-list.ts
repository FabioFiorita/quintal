import type { UpdateList } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { changeCachedList, listChange, listKey, refreshLists, restoreCachedList } from "./keys.ts";

export interface UpdateListVariables {
  readonly listId: string;
  readonly changes: UpdateList;
}

export function updateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, changes }: UpdateListVariables) => client.updateList(listId, changes),
    onMutate: ({ listId, changes: { kind: _kind, ...settings } }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) => ({
        ...detail,
        ...Object.fromEntries(Object.entries(settings).filter(([, value]) => value !== undefined)),
      })),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_list, _error, { listId, changes }, _snapshot, { client: queryClient }) => {
      if (changes.kind !== undefined) {
        await queryClient.invalidateQueries({ queryKey: listKey(listId) });
      }
      await refreshLists(queryClient);
    },
  });
}

export function useUpdateList() {
  return useMutation(updateListMutationOptions(useTastikClient()));
}

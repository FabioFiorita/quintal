import type { UpdateList } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, refreshLists } from "./keys.ts";

export interface UpdateListVariables {
  readonly listId: string;
  readonly changes: UpdateList;
}

export function updateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, changes }: UpdateListVariables) => client.updateList(listId, changes),
    onSuccess: async (_list, _variables, _result, { client: queryClient }) =>
      refreshLists(queryClient),
  });
}

export function useUpdateList() {
  return useMutation(updateListMutationOptions(useTastikClient()));
}

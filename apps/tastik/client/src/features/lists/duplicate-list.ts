import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { DuplicateList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, refreshLists } from "./keys.ts";

export interface DuplicateListVariables {
  readonly listId: string;
  readonly copy: DuplicateList;
}

export function duplicateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, copy }: DuplicateListVariables) => client.duplicateList(listId, copy),
    onSuccess: async (_list, _variables, _result, { client: queryClient }) =>
      refreshLists(queryClient),
  });
}

export function useDuplicateList() {
  return useMutation(duplicateListMutationOptions(useTastikClient()));
}

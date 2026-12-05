import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { DuplicateList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, settleCachedLists, withListAdded } from "./keys.ts";

export interface DuplicateListVariables {
  readonly listId: string;
  readonly copy: DuplicateList;
}

export function duplicateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, copy }: DuplicateListVariables) => client.duplicateList(listId, copy),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (list, _variables, started, { client: queryClient }) =>
      settleCachedLists(queryClient, started, withListAdded(list)),
  });
}

export function useDuplicateList() {
  return useMutation(duplicateListMutationOptions(useTastikClient()));
}

import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { DuplicateList, List } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, settleNewList, showNewList, withdrawNewList } from "./keys.ts";

export interface DuplicateListVariables {
  readonly listId: string;
  readonly copy: DuplicateList;
}

function copied(source: List, { id, name }: DuplicateList): List {
  const createdAt = new Date().toISOString();
  return { ...source, id, name, role: "owner", shared: false, createdAt, updatedAt: createdAt };
}

export function duplicateListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, copy }: DuplicateListVariables) => client.duplicateList(listId, copy),
    onMutate: ({ listId, copy }, { client: queryClient }) =>
      showNewList(queryClient, (lists) => {
        const source = lists.find(({ id }) => id === listId);
        return source && copied(source, copy);
      }),
    onError: (_error, { copy }, started, { client: queryClient }) =>
      withdrawNewList(queryClient, started, copy.id),
    onSuccess: (list, _variables, started, { client: queryClient }) =>
      settleNewList(queryClient, started, list),
  });
}

export function useDuplicateList() {
  return useMutation(duplicateListMutationOptions(useTastikClient()));
}

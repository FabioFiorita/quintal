import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { startCachedChange } from "@quintal/api/client";
import type { CreateList } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { newListChange, settleCachedLists, withListAdded } from "./keys.ts";

export function createListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: CreateList) => client.createList(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (list, _input, started, { client: queryClient }) => {
      settleCachedLists(queryClient, started, withListAdded(list));
      return queryClient.invalidateQueries({ queryKey: v4ActiveListsKey });
    },
  });
}

export function useCreateList() {
  return useMutation(createListMutationOptions(useTastikClient()));
}

import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CreateDraftedList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listKey, newListChange, settleCachedLists, summaryOf, withListAdded } from "./keys.ts";

export function createDraftedListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: CreateDraftedList) => client.createDraftedList(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (detail, _input, started, { client: queryClient }) => {
      settleCachedQuery(queryClient, listKey(detail.id), started, detail);
      settleCachedLists(queryClient, started, withListAdded(summaryOf(detail)));
    },
  });
}

export function useCreateDraftedList() {
  return useMutation(createDraftedListMutationOptions(useTastikClient()));
}

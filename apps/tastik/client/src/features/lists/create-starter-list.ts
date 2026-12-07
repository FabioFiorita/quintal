import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CreateStarterList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listKey, newListChange, settleCachedLists, summaryOf, withListAdded } from "./keys.ts";

export function createStarterListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: CreateStarterList) => client.createStarterList(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (detail, _input, started, { client: queryClient }) => {
      settleCachedQuery(queryClient, listKey(detail.id), started, detail);
      settleCachedLists(queryClient, started, withListAdded(summaryOf(detail)));
    },
  });
}

export function useCreateStarterList() {
  return useMutation(createStarterListMutationOptions(useTastikClient()));
}

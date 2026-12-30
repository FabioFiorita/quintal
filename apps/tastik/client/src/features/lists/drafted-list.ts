import { settleCachedQuery, startCachedChange, changeOptions } from "@quintal/api/client";
import { summaryOf, type CreateDraftedList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { listKey, newListChange, settleCachedLists, withListAdded } from "./keys.ts";

function createDraftedListMutationOptions(client: TastikClient) {
  return changeOptions({
    ...newListChange,
    mutationFn: (input: CreateDraftedList) => client.createDraftedList(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (detail, _input, started, { client: queryClient }) => {
      settleCachedQuery(queryClient, listKey(detail.id), started, detail);
      settleCachedLists(queryClient, started, withListAdded(summaryOf(detail)));
    },
  });
}

export const useCreateDraftedList = tastik.change(createDraftedListMutationOptions);

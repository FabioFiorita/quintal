import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { DescribeList } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listKey, newListChange, refreshLists } from "./keys.ts";

export function describeListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...newListChange,
    mutationFn: (input: DescribeList) => client.describeList(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: async (detail, _input, started, { client: queryClient }) => {
      settleCachedQuery(queryClient, listKey(detail.id), started, detail);
      await refreshLists(queryClient);
    },
  });
}

export function useDescribeList() {
  return useMutation(describeListMutationOptions(useTastikClient()));
}

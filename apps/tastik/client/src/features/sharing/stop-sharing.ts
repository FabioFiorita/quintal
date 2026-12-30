import { changeOptions } from "@quintal/api/client";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { keepCachedPeople, restoreCachedPeople, sharingChange } from "./keys.ts";

export function stopSharingMutationOptions(client: TastikClient) {
  return changeOptions({
    ...sharingChange,
    mutationFn: (listId: string) => client.stopSharing(listId),
    onMutate: (listId, { client: queryClient }) =>
      keepCachedPeople(queryClient, listId, {
        member: ({ role }) => role === "owner",
        invitation: () => false,
      }),
    onError: (_error, listId, before, { client: queryClient }) =>
      restoreCachedPeople(queryClient, listId, before),
  });
}

export const useStopSharing = tastik.change(stopSharingMutationOptions);

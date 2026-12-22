import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { ListDetail, OrganizeItems } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted } from "./items.ts";
import { listKey, refreshLists, smartAddChange } from "./keys.ts";

export interface SmartAddVariables {
  readonly listId: string;
  readonly note: string;
}

export function smartAddMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...smartAddChange,
    mutationFn: ({ listId, note }: SmartAddVariables) => client.smartAddItems(listId, { note }),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: async ({ items }, { listId }, started, { client: queryClient }) => {
      const detail = queryClient.getQueryData<ListDetail>(listKey(listId));
      if (detail) {
        const added = items.filter((item) => !detail.items.some((entry) => entry.id === item.id));
        settleCachedQuery(
          queryClient,
          listKey(listId),
          started,
          counted({ ...detail, items: [...detail.items, ...added] }),
        );
      }
      await refreshLists(queryClient);
    },
  });
}

export function useSmartAddItems() {
  return useMutation(smartAddMutationOptions(useTastikClient()));
}

export function usePreviewItems(listId: string) {
  const client = useTastikClient();
  return useMutation({
    mutationFn: (note: string) => client.previewItems(listId, { note }),
    retry: false,
    networkMode: "always",
  });
}

export function useOrganizeItems(listId: string) {
  const client = useTastikClient();
  return useMutation({
    mutationFn: (chosen: OrganizeItems) => client.organizeItems(listId, chosen),
    retry: false,
    networkMode: "always",
  });
}

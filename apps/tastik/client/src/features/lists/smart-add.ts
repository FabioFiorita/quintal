import type { AiPermission } from "@quintal/ai/client";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { ListDetail, SmartAdd } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik, useTastikClient } from "../../product.ts";
import { counted } from "./items.ts";
import { aiReading, listKey, refreshLists, smartAddChange } from "./keys.ts";

interface AllowedNote extends SmartAdd {
  readonly permission: AiPermission;
}

export interface SmartAddVariables extends AllowedNote {
  readonly listId: string;
}

export function smartAddMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...smartAddChange,
    mutationFn: ({ listId, note, tagId, permission }: SmartAddVariables) =>
      client.smartAddItems(listId, { note, tagId }, permission),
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

export const useSmartAddItems = tastik.change(smartAddMutationOptions);

export function usePreviewItems(listId: string) {
  const client = useTastikClient();
  return useMutation({
    ...aiReading.previewItems,
    mutationFn: ({ note, tagId, permission }: AllowedNote) =>
      client.previewItems(listId, { note, tagId }, permission),
    retry: false,
    networkMode: "always",
  });
}

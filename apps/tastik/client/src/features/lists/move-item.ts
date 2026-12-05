import type { MoveItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, moved } from "./items.ts";
import {
  changeCachedList,
  isLastChangeTo,
  moveItemChange,
  settleListChange,
  undoListChange,
} from "./keys.ts";

export interface MoveItemVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly move: MoveItem;
}

export function moveItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...moveItemChange,
    mutationFn: ({ listId, itemId, move }: MoveItemVariables) =>
      client.moveItem(listId, itemId, move),
    onMutate: ({ listId, itemId, move }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        counted({ ...detail, items: moved(detail.items, itemId, move) }),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (detail, { listId }, before, { client: queryClient }) => {
      if (isLastChangeTo(queryClient, listId)) {
        settleListChange(queryClient, listId, before, () => detail);
      }
    },
  });
}

export function useMoveItem() {
  return useMutation(moveItemMutationOptions(useTastikClient()));
}

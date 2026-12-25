import { removesItsRow } from "../lists/change-failure.ts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { keepCachedPeople, refreshSharing, restoreCachedPeople, sharingChange } from "./keys.ts";

export interface RemoveCollaboratorVariables {
  readonly listId: string;
  readonly accountId: string;
}

export function removeCollaboratorMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    ...removesItsRow,
    mutationFn: ({ listId, accountId }: RemoveCollaboratorVariables) =>
      client.removeCollaborator(listId, accountId),
    onMutate: ({ listId, accountId }, { client: queryClient }) =>
      keepCachedPeople(queryClient, listId, { member: ({ id }) => id !== accountId }),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      restoreCachedPeople(queryClient, listId, before),
    onSettled: (_nothing, _error, _variables, _before, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export const useRemoveCollaborator = tastik.change(removeCollaboratorMutationOptions);

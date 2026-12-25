import { removesItsRow } from "../lists/change-failure.ts";
import type { ListDetail, Member } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { keepCachedPeople, restoreCachedPeople, sharingChange } from "./keys.ts";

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
  });
}

export function canRemoveMember(list: Pick<ListDetail, "role">, member: Pick<Member, "role">) {
  return list.role === "owner" && member.role === "editor";
}

export const useRemoveCollaborator = tastik.change(removeCollaboratorMutationOptions);

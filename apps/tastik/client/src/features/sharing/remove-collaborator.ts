import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export interface RemoveCollaboratorVariables {
  readonly listId: string;
  readonly accountId: string;
}

export function removeCollaboratorMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ listId, accountId }: RemoveCollaboratorVariables) =>
      client.removeCollaborator(listId, accountId),
    onSettled: (_nothing, _error, _variables, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useRemoveCollaborator() {
  return useMutation(removeCollaboratorMutationOptions(useTastikClient()));
}

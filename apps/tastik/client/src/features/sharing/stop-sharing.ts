import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export function stopSharingMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (listId: string) => client.stopSharing(listId),
    onSettled: (_nothing, _error, _listId, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useStopSharing() {
  return useMutation(stopSharingMutationOptions(useTastikClient()));
}

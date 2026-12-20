import { changeCachedQuery, refreshAfterLastChange, restoreCachedQuery } from "@quintal/api/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { removesItsRow } from "../lists/change-failure.ts";
import { assistantsChange, connectedAssistantsKey } from "./keys.ts";

export function disconnectAssistantMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...assistantsChange,
    ...removesItsRow,
    mutationFn: (assistantId: string) => client.disconnectAssistant(assistantId),
    onMutate: (assistantId, { client: queryClient }) =>
      changeCachedQuery<ConnectedAssistant[]>(queryClient, connectedAssistantsKey, (connected) =>
        connected.filter(({ id }) => id !== assistantId),
      ),
    onError: (_error, _assistantId, before, { client: queryClient }) =>
      restoreCachedQuery(queryClient, connectedAssistantsKey, before),
    onSettled: (_nothing, _error, _assistantId, _before, { client: queryClient }) => {
      void refreshAfterLastChange(queryClient, assistantsChange.mutationKey, () =>
        queryClient.invalidateQueries({ queryKey: connectedAssistantsKey }),
      );
    },
  });
}

export function useDisconnectAssistant() {
  const disconnection = useMutation(disconnectAssistantMutationOptions(useTastikClient()));
  return {
    ...disconnection,
    mutate: (assistantId: string, { onSuccess }: { onSuccess?: () => void } = {}) =>
      void disconnection.mutateAsync(assistantId).then(onSuccess, () => undefined),
  };
}

import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { connectedAssistantsKey } from "./keys.ts";

export function disconnectAssistantMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (assistantId: string) => client.disconnectAssistant(assistantId),
    onSettled: (_nothing, _error, _assistantId, _result, { client: queryClient }) =>
      queryClient.invalidateQueries({ queryKey: connectedAssistantsKey }),
  });
}

export function useDisconnectAssistant() {
  return useMutation(disconnectAssistantMutationOptions(useTastikClient()));
}

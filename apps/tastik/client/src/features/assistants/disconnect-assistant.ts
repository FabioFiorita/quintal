import { removesRows } from "@quintal/api/client";
import type { ConnectedAssistant } from "@tastik/contracts";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../product.ts";
import { removesItsRow } from "../lists/change-failure.ts";
import { assistantsChange, connectedAssistantsKey } from "./keys.ts";

function disconnectAssistantMutationOptions(client: TastikClient) {
  return removesRows({
    key: connectedAssistantsKey,
    change: { ...assistantsChange, ...removesItsRow },
    send: (assistantId: string) => client.disconnectAssistant(assistantId),
    stays: ({ id }: ConnectedAssistant, assistantId) => id !== assistantId,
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

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { connectedAssistantsKey } from "./keys.ts";

export function connectedAssistantsQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: connectedAssistantsKey,
    queryFn: ({ signal }) => client.listAssistants(signal),
  });
}

export function useConnectedAssistants() {
  return useQuery(connectedAssistantsQueryOptions(useTastikClient()));
}

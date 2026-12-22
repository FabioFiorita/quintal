import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { historyKey } from "./keys.ts";

export function historyQueryOptions(client: CapshugClient, date: string, personId?: string) {
  return queryOptions({
    queryKey: historyKey(date, personId),
    queryFn: ({ signal }) => client.history(date, signal, personId),
  });
}

export function useHistory(date: string, personId?: string) {
  return useQuery(historyQueryOptions(useCapshugClient(), date, personId));
}

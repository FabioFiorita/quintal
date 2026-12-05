import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { historyKey } from "./keys.ts";

export function historyQueryOptions(client: CapshugClient, date: string) {
  return queryOptions({
    queryKey: historyKey(date),
    queryFn: ({ signal }) => client.history(date, signal),
  });
}

export function useHistory(date: string) {
  return useQuery(historyQueryOptions(useCapshugClient(), date));
}

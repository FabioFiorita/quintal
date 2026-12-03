import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listsKey } from "./keys.ts";

export function listsQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: listsKey,
    queryFn: ({ signal }) => client.listLists(signal),
  });
}

export function useLists() {
  return useQuery(listsQueryOptions(useTastikClient()));
}

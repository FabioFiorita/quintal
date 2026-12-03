import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listKey } from "./keys.ts";

export function listQueryOptions(client: TastikClient, listId: string) {
  return queryOptions({
    queryKey: listKey(listId),
    queryFn: ({ signal }) => client.getList(listId, signal),
  });
}

export function useList(listId: string) {
  return useQuery(listQueryOptions(useTastikClient(), listId));
}

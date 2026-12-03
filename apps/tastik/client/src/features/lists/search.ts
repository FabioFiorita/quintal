import { limits } from "@tastik/contracts";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function searchable(text: string) {
  return text.trim().length >= limits.searchLength.min;
}

export function searchQueryOptions(client: TastikClient, text: string) {
  const query = text.trim();
  return queryOptions({
    queryKey: ["tastik", "search", query] as const,
    queryFn: ({ signal }) => client.search(query, signal),
    enabled: searchable(query),
    placeholderData: keepPreviousData,
  });
}

export function useSearch(text: string) {
  return useQuery(searchQueryOptions(useTastikClient(), text));
}

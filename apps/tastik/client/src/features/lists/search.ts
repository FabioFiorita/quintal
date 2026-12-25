import { limits, type SearchResult } from "@tastik/contracts";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import type { Translate } from "@tastik/i18n";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../product.ts";

export function searchable(text: string) {
  return text.trim().length >= limits.searchLength.min;
}

function searchQueryOptions(client: TastikClient, text: string) {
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

function matched(result: SearchResult) {
  switch (result.match) {
    case "list":
      return result.list;
    case "item":
      return result.item;
    case "tag":
      return result.tag;
  }
}

export function searchResultKey(result: SearchResult) {
  return matched(result).id;
}

export function searchResultWords(t: Translate, result: SearchResult) {
  const list = result.list.name;
  const details = { list: t("search.list"), item: list, tag: t("search.tagIn", { list }) };
  return { title: matched(result).name, detail: details[result.match] };
}

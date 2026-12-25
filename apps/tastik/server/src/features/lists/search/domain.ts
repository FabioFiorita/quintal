import type { SearchResult, SearchResults } from "@tastik/contracts";
import { itemOf } from "../items/records.pure.ts";
import type { ListsContext } from "../model.pure.ts";

export async function search(context: ListsContext, text: string): Promise<SearchResults> {
  const limit = context.limits.searchResults;
  const found = await context.store.search(context.accountId, text, limit + 1);
  const all: SearchResult[] = [
    ...found.lists.map((list) => ({ match: "list" as const, list })),
    ...found.tags.map(({ list, tag }) => ({ match: "tag" as const, list, tag })),
    ...found.items.map(({ list, record }) => ({
      match: "item" as const,
      list,
      item: itemOf(record),
    })),
  ];
  return { results: all.slice(0, limit), more: all.length > limit };
}

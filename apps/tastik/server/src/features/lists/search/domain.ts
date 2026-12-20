import { itemOf } from "../items/records.pure.ts";
import type { Item, ListReference, ListsContext, Tag } from "../model.pure.ts";

type SearchResult =
  | { match: "list"; list: ListReference }
  | { match: "item"; list: ListReference; item: Item }
  | { match: "tag"; list: ListReference; tag: Tag };

export async function search(
  context: ListsContext,
  text: string,
): Promise<{ results: SearchResult[]; more: boolean }> {
  const limit = context.rules.limits.searchResults;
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

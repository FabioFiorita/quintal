import {
  searchQuerySchema,
  searchResultsSchema,
  searchText,
  type SearchResult,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { itemOf } from "../items.ts";
import { checked, parse } from "./local-answers.ts";
import type { LocalSession } from "./local-session.ts";
import { byName, visibleLists, type StoredList } from "./local-world.ts";

function reference({ id, name, kind, icon, color }: StoredList) {
  return { id, name, kind, icon, color };
}

export function localSearch({
  world,
  limits,
  beginRead,
}: LocalSession): Pick<TastikClient, "search"> {
  return {
    async search(text, signal) {
      const me = await beginRead("search", signal);
      const needle = searchText(parse(searchQuerySchema, { q: text }).q);
      const has = (value: string) => searchText(value).includes(needle);
      const lists = visibleLists(world, me);
      const all: SearchResult[] = [
        ...lists
          .filter((list) => has(list.name))
          .sort(byName)
          .map((list) => ({ match: "list" as const, list: reference(list) })),
        ...lists
          .flatMap((list) => list.tags.filter((tag) => has(tag.name)).map((tag) => ({ list, tag })))
          .sort((a, b) => byName(a.tag, b.tag))
          .map(({ list, tag }) => ({ match: "tag" as const, list: reference(list), tag })),
        ...lists
          .flatMap((list) =>
            list.records
              .filter((record) => has(record.name) || has(record.notes))
              .map((record) => ({ list, item: itemOf(record) })),
          )
          .sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt))
          .map(({ list, item }) => ({ match: "item" as const, list: reference(list), item })),
      ];
      return checked(searchResultsSchema, {
        results: all.slice(0, limits.searchResults),
        more: all.length > limits.searchResults,
      });
    },
  };
}

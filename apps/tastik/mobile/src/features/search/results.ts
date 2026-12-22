import { searchable, useSearch } from "@tastik/client";
import type { SearchResult } from "@tastik/contracts";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function resultKey(result: SearchResult): string {
  switch (result.match) {
    case "list":
      return `list-${result.list.id}`;
    case "item":
      return `item-${result.item.id}`;
    case "tag":
      return `tag-${result.tag.id}`;
  }
}

export function useResultText(result: SearchResult) {
  const { t } = useLanguage();
  const { list } = result;
  switch (result.match) {
    case "list":
      return { title: list.name, detail: t("search.list") };
    case "item":
      return { title: result.item.name, detail: list.name };
    case "tag":
      return { title: result.tag.name, detail: t("search.tagIn", { list: list.name }) };
  }
}

export function useSearchResults(text: string) {
  const { t } = useLanguage();
  const search = useSearch(text);
  const ready = searchable(text);
  const found = ready ? search.data : undefined;

  function status(): string | undefined {
    if (!ready) return t("search.short");
    if (search.isError) return problemMessage(t, search.error);
    if (!found) return t("search.searching");
    if (found.results.length === 0) return t("search.none", { text: text.trim() });
    return undefined;
  }

  return { results: found?.results ?? [], more: found?.more === true, message: status() };
}

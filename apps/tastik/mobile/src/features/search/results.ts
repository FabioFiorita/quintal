import { searchable, useSearch } from "@tastik/client";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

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

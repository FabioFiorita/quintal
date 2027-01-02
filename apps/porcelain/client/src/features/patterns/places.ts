import type { PatternsOfProject } from "@porcelain/contracts";
import { dateWords } from "../../words.ts";
import { type Language, usePatternFinder } from "./patterns.ts";

export function usePlaces(language: Language, project: string, found: PatternsOfProject) {
  const { t, locale } = language;
  const { find, stateOf } = usePatternFinder(language, project, found);
  const { places } = found;
  const title = t("patterns.places");
  const state = stateOf();
  const again = () => find();
  return {
    places,
    state,
    finding: { state, words: t("patterns.places.working"), onRetry: again },
    title: places ? `${title}, ${dateWords(locale).day(places.foundAt)}` : title,
    find: again,
  };
}

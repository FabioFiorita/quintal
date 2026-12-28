import { citationMarks, type HistoryCitation } from "@porcelain/contracts";

export function citedText(text: string, citations: readonly HistoryCitation[]) {
  const named = [...text.matchAll(citationMarks)].map(([, mark]) => mark);
  return {
    words: text.replaceAll(citationMarks, ""),
    cited: citations.filter(({ mark }) => named.includes(mark)),
  };
}

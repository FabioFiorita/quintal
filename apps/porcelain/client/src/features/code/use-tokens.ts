import { queryOptions, useQuery } from "@tanstack/react-query";
import type { Token } from "@porcelain/contracts/rules";
import { highlight, languageOf } from "./highlight.ts";

const biggest = 300_000;

export function tokensQuery(path: string, code: string | null) {
  const language = languageOf(path);
  const wanted = language !== undefined && code !== null && code.length <= biggest;
  return queryOptions({
    queryKey: ["tokens", language, code],
    queryFn: () => (wanted ? highlight(code, language) : null),
    enabled: wanted,
    staleTime: Infinity,
  });
}

export function useTokens(path: string, code: string | null): readonly (readonly Token[])[] | null {
  return useQuery(tokensQuery(path, code)).data ?? null;
}

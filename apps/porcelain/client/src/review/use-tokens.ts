import { useQuery } from "@tanstack/react-query";
import type { Token } from "@porcelain/contracts/rules";
import { highlight, languageOf } from "./highlight.ts";

const biggest = 300_000;

export function useTokens(path: string, code: string | null): readonly (readonly Token[])[] | null {
  const language = languageOf(path);
  const wanted = language !== undefined && code !== null && code.length <= biggest;
  const { data } = useQuery({
    queryKey: ["tokens", language, code],
    queryFn: () => (wanted ? highlight(code, language) : null),
    enabled: wanted,
    staleTime: Infinity,
    gcTime: 60_000,
  });
  return data ?? null;
}

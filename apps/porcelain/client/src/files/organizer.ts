import type { SuggestLayout } from "@porcelain/contracts";
import { useAcceptLayout, useIsOrganizing, useSuggestLayout } from "../changes.ts";
import { useFileLayout } from "../queries.ts";
import { makerNames } from "../review/related.ts";

export function useOrganizer(projectId: string, language: SuggestLayout["language"]) {
  const suggest = useSuggestLayout(projectId);
  const { mutate: answer, isPending: answering, error: refused } = useAcceptLayout(projectId);
  const working = useIsOrganizing(projectId);
  const { data: layout } = useFileLayout(projectId);
  const suggestion = working ? null : (layout?.suggestion ?? null);
  const error = refused ?? suggest.error;
  return {
    organize: () => suggest.mutate({ language }),
    working,
    suggestion,
    maker: suggestion && makerNames[suggestion.madeBy],
    accept: answer,
    dismiss: () => answer([]),
    answering,
    error,
    failed: !working && Boolean(error ?? suggest.data?.problem),
  };
}

export type Organizer = ReturnType<typeof useOrganizer>;

import { useMutationState, type Mutation, type MutationState } from "@tanstack/react-query";
import { useState } from "react";
import { TastikApiError } from "../../errors.ts";
import { changedListId, itemChange, listChange } from "./keys.ts";

type ChangeState = Pick<MutationState, "status" | "error" | "submittedAt" | "variables">;

export function showsQuickAddRetry({ meta, state }: Mutation) {
  return (
    meta?.quickAdd === true &&
    !(state.error instanceof TastikApiError && state.error.status === 402)
  );
}

export function latestChangeFailure(
  changes: readonly ChangeState[],
  listId: string,
  since: number,
): unknown {
  let latest: ChangeState | undefined;
  for (const change of changes) {
    if (changedListId(change.variables) !== listId || change.submittedAt < since) continue;
    if (!latest || change.submittedAt >= latest.submittedAt) latest = change;
  }
  return latest?.status === "error" ? latest.error : undefined;
}

function useChangeFailure(mutationKey: readonly unknown[], listId: string) {
  const [since] = useState(() => Date.now());
  const changes = useMutationState({
    filters: { mutationKey },
    select: (mutation): ChangeState =>
      showsQuickAddRetry(mutation) ? { ...mutation.state, error: null } : mutation.state,
  });
  return latestChangeFailure(changes, listId, since);
}

export function useItemChangeFailure(listId: string) {
  return useChangeFailure(itemChange.mutationKey, listId);
}

export function useListChangeFailure(listId: string) {
  return useChangeFailure(listChange.mutationKey, listId);
}

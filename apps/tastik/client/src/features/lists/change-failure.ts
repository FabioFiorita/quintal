import { useMutationState, type MutationState } from "@tanstack/react-query";
import { useState } from "react";
import { itemChange, listChange } from "./keys.ts";

type ChangeState = Pick<MutationState, "status" | "error" | "submittedAt" | "variables">;

function changedListId(variables: unknown) {
  if (typeof variables === "string") return variables;
  if (typeof variables === "object" && variables !== null && "listId" in variables) {
    return variables.listId;
  }
  return undefined;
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
    select: ({ state }): ChangeState => state,
  });
  return latestChangeFailure(changes, listId, since);
}

export function useItemChangeFailure(listId: string) {
  return useChangeFailure(itemChange.mutationKey, listId);
}

export function useListChangeFailure(listId: string) {
  return useChangeFailure(listChange.mutationKey, listId);
}

import { endsSession, useIsOffline } from "@quintal/api/client";
import { requiresSubscription } from "@quintal/subscriptions/client";
import {
  useMutationState,
  type Mutation,
  type MutationState,
  type QueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { TastikApiError, TastikOfflineError } from "../../product.ts";
import { changedListId, itemChange, listChange } from "./keys.ts";

type ChangeState = Pick<MutationState, "status" | "error" | "submittedAt" | "variables">;

export const removesItsRow = { meta: { removesItsRow: true } } as const;

export const showsItsOwnFailure = { meta: { showsItsOwnFailure: true } } as const;

function opensAnotherScreen(error: unknown) {
  return endsSession(error) || requiresSubscription(error);
}

export function onUnseenRemovalFailure(queryClient: QueryClient, failed: (error: unknown) => void) {
  const onScreen = new WeakSet<object>();
  return queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "observerAdded") onScreen.add(event.mutation);
    if (event.type === "observerRemoved") onScreen.delete(event.mutation);
    if (event.type !== "updated" || event.action.type !== "error") return;
    const { error } = event.action;
    if (event.mutation.meta?.removesItsRow !== true || onScreen.has(event.mutation)) return;
    if (opensAnotherScreen(error)) return;
    failed(error);
  });
}

export function showsQuickAddRetry({ meta, state }: Mutation) {
  return (
    meta?.quickAdd === true &&
    !(state.error instanceof TastikApiError && state.error.status === 402)
  );
}

function showsFailureElsewhere(mutation: Mutation) {
  return mutation.meta?.showsItsOwnFailure === true || showsQuickAddRetry(mutation);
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
  const offline = useIsOffline();
  const changes = useMutationState({
    filters: { mutationKey },
    select: (mutation): ChangeState =>
      showsFailureElsewhere(mutation) ? { ...mutation.state, error: null } : mutation.state,
  });
  const failure = latestChangeFailure(changes, listId, since);
  return failure instanceof TastikOfflineError && !offline ? undefined : failure;
}

export function useItemChangeFailure(listId: string) {
  return useChangeFailure(itemChange.mutationKey, listId);
}

export function useListChangeFailure(listId: string) {
  return useChangeFailure(listChange.mutationKey, listId);
}

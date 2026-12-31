import type { DoseChanges, DoseTiming } from "@capshug/contracts";
import { hashKey, type MutationKey, type QueryClient } from "@tanstack/react-query";
import { takeAsNeededChange, takeDosesChange } from "../../keys.ts";

const taking = new Set(
  [takeDosesChange, takeAsNeededChange].map(({ mutationKey }) => hashKey(mutationKey)),
);

export function isDoseTaken(mutationKey: MutationKey | undefined) {
  return mutationKey !== undefined && taking.has(hashKey(mutationKey));
}

export function takenDoseTimings(
  mutationKey: MutationKey | undefined,
  saved: unknown,
): readonly DoseTiming[] {
  if (!isDoseTaken(mutationKey)) return [];
  const { doses } = saved as DoseChanges;
  return doses.flatMap(({ timing }) => (timing === null ? [] : [timing]));
}

export function onKeptDoseLost(queryClient: QueryClient, lost: (error: unknown) => void) {
  return queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    const { options, state } = event.mutation;
    const keptFromBefore = state.context === undefined;
    if (keptFromBefore && isDoseTaken(options.mutationKey)) lost(event.action.error);
  });
}

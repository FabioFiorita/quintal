import type { DoseChanges, DoseTiming } from "@capshug/contracts";
import { hashKey, type MutationKey } from "@tanstack/react-query";
import { takeAsNeededChange, takeDosesChange } from "./keys.ts";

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

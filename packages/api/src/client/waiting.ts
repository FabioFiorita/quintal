import { useMutationState, type MutationKey } from "@tanstack/react-query";
import { waitsOnThePhone } from "./offline.ts";

export function useChangesWaiting<Selected>(
  mutationKey: MutationKey,
  select: (variables: unknown) => Selected,
): Selected[] {
  return useMutationState({
    filters: { mutationKey, predicate: waitsOnThePhone },
    select: (mutation) => select(mutation.state.variables),
  });
}

import { hashKey, type MutationKey } from "@tanstack/react-query";
import { takeAsNeededChange, takeDosesChange } from "./keys.ts";

const taking = new Set(
  [takeDosesChange, takeAsNeededChange].map(({ mutationKey }) => hashKey(mutationKey)),
);

export function isDoseTaken(mutationKey: MutationKey | undefined) {
  return mutationKey !== undefined && taking.has(hashKey(mutationKey));
}

import type { DoseChanges, DoseVersions } from "@capshug/contracts";
import type { MutationState, QueryClient } from "@tanstack/react-query";
import { skipDosesChange, takeDosesChange } from "../../keys.ts";
import type { ResolvedDoses } from "./resolved.ts";

type Recording = MutationState<DoseChanges, Error, DoseVersions, ResolvedDoses | undefined>;

export function lastRecording(queryClient: QueryClient, undone: DoseVersions["doses"]) {
  const ids = new Set(undone.map(({ id }) => id));
  const mutations = queryClient.getMutationCache();
  return [takeDosesChange, skipDosesChange]
    .flatMap(({ mutationKey }) => mutations.findAll({ mutationKey }))
    .map(({ state }) => state as Recording)
    .filter(({ variables }) => variables?.doses.some(({ id }) => ids.has(id)))
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .at(-1);
}

import { changeOptions } from "@quintal/api/client";
import type { DoseVersions } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { takeDosesChange } from "../../keys.ts";
import { resolveCachedDoses, undoneWhenItFails } from "./resolved.ts";

export interface TakeDosesVariables extends DoseVersions {
  readonly takenAt: string;
}

export function takeDosesMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...takeDosesChange,
    ...undoneWhenItFails,
    mutationFn: (input: TakeDosesVariables) => client.takeDoses(input),
    onMutate: ({ doses, takenAt }, { client: queryClient }) =>
      resolveCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        { status: "taken", takenAt },
      ),
  });
}

export const useTakeDoses = capshug.change(takeDosesMutationOptions);

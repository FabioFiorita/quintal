import { changeOptions } from "@quintal/api/client";
import type { DoseVersions } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { skipDosesChange } from "../../keys.ts";
import { resolveCachedDoses, undoneWhenItFails } from "./resolved.ts";

export function skipDosesMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...skipDosesChange,
    ...undoneWhenItFails,
    mutationFn: (input: DoseVersions) => client.skipDoses(input),
    onMutate: ({ doses }, { client: queryClient }) =>
      resolveCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        { status: "skipped" },
      ),
  });
}

export const useSkipDoses = capshug.change(skipDosesMutationOptions);

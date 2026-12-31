import { changeOptions } from "@quintal/api/client";
import type { DoseVersions } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { doseChange } from "../../keys.ts";
import { reloadsWhenSettled } from "../../refresh.ts";

export function deleteDosesMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "delete"],
    ...reloadsWhenSettled,
    mutationFn: (input: DoseVersions) => client.deleteDoses(input),
  });
}

export const useDeleteDoses = capshug.change(deleteDosesMutationOptions);

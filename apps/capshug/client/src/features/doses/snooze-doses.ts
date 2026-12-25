import type { SnoozeDoses } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { snoozeDosesChange } from "./keys.ts";
import { changeCachedDays, undoneWhenItFails, withDosesSnoozed } from "./resolved.ts";

export interface SnoozeDosesVariables extends SnoozeDoses {
  readonly snoozedAt: string;
}

const minute = 60_000;

export function snoozeDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...snoozeDosesChange,
    ...undoneWhenItFails,
    mutationFn: (input: SnoozeDosesVariables) => client.snoozeDoses(input),
    onMutate: ({ doses, minutes, snoozedAt }, { client: queryClient }) =>
      changeCachedDays(queryClient, (day) =>
        withDosesSnoozed(
          day,
          doses.map(({ id }) => id),
          new Date(Date.parse(snoozedAt) + minutes * minute).toISOString(),
        ),
      ),
  });
}

export const useSnoozeDoses = capshug.change(snoozeDosesMutationOptions);

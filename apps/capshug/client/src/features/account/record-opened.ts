import type { AppOpened } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function recordOpenedMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationKey: ["account", "opened"],
    mutationFn: (input: AppOpened) => client.recordOpened(input),
  });
}

export function useRecordOpened() {
  return useMutation(recordOpenedMutationOptions(useCapshugClient()));
}

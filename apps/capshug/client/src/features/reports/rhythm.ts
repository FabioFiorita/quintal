import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { personRhythmKey, rhythmKey } from "./keys.ts";

function rhythmQueryOptions(client: CapshugClient, personId?: string) {
  return queryOptions({
    queryKey: personId === undefined ? rhythmKey : personRhythmKey(personId),
    queryFn: ({ signal }) => client.rhythm(signal, personId),
  });
}

export function useRhythm(personId?: string) {
  return useQuery(rhythmQueryOptions(useCapshugClient(), personId));
}

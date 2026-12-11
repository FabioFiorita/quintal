import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { rhythmKey } from "./keys.ts";

export function rhythmQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: rhythmKey,
    queryFn: ({ signal }) => client.rhythm(signal),
  });
}

export function useRhythm() {
  return useQuery(rhythmQueryOptions(useCapshugClient()));
}

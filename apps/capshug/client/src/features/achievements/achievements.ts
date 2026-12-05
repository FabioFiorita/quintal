import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { achievementsKey } from "./keys.ts";

export function achievementsQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: achievementsKey,
    queryFn: ({ signal }) => client.achievements(signal),
  });
}

export function useAchievements() {
  return useQuery(achievementsQueryOptions(useCapshugClient()));
}

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { dayKey } from "./keys.ts";

export function dayQueryOptions(client: CapshugClient, date: string) {
  return queryOptions({
    queryKey: dayKey(date),
    queryFn: ({ signal }) => client.day(date, signal),
  });
}

export function useDay(date: string) {
  return useQuery(dayQueryOptions(useCapshugClient(), date));
}

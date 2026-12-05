import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { devicesKey } from "./keys.ts";

export function devicesQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: devicesKey,
    queryFn: ({ signal }) => client.listDevices(signal),
  });
}

export function useDevices() {
  return useQuery(devicesQueryOptions(useCapshugClient()));
}

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export const v4ImportKey = ["tastik", "imports", "v4"] as const;

export function v4ImportReceiptQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: v4ImportKey,
    queryFn: ({ signal }) => client.v4ImportReceipt(signal),
  });
}

export function useV4ImportReceipt() {
  return useQuery(v4ImportReceiptQueryOptions(useTastikClient()));
}

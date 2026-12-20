import { queryOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";

export const v4ImportKey = ["tastik", "imports", "v4"] as const;

export function v4ImportReceiptQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: v4ImportKey,
    queryFn: ({ signal }) => client.v4ImportReceipt(signal),
  });
}

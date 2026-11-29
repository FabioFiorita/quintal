import { queryOptions } from "@tanstack/react-query";
import type { FinancesClient } from "../../client.ts";

export function accountsQueryOptions(client: FinancesClient) {
  return queryOptions({
    queryKey: ["finances", "accounts"],
    queryFn: ({ signal }) => client.listAccounts(signal),
  });
}

export function monthReviewQueryOptions(client: FinancesClient, accountId: string, month: string) {
  return queryOptions({
    queryKey: ["finances", "accounts", accountId, "months", month],
    queryFn: ({ signal }) => client.readMonth(accountId, month, signal),
  });
}

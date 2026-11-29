import {
  accountsResponseSchema,
  monthReviewSchema,
  type AccountsResponse,
  type MonthReview,
} from "@finances/contracts";

export interface FinancesClient {
  listAccounts(signal: AbortSignal): Promise<AccountsResponse>;
  readMonth(accountId: string, month: string, signal: AbortSignal): Promise<MonthReview>;
}

export function createFinancesClient(): FinancesClient {
  async function read(path: string, signal: AbortSignal): Promise<unknown> {
    const response = await fetch(path, { signal });
    if (!response.ok) throw new Error(`Finances request failed (${response.status}).`);
    return response.json();
  }

  return {
    async listAccounts(signal) {
      return accountsResponseSchema.parse(await read("/api/accounts", signal));
    },
    async readMonth(accountId, month, signal) {
      const path = `/api/accounts/${encodeURIComponent(accountId)}/months/${encodeURIComponent(month)}`;
      return monthReviewSchema.parse(await read(path, signal));
    },
  };
}

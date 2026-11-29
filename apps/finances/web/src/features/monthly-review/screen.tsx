import {
  accountsQueryOptions,
  monthReviewQueryOptions,
  type FinancesClient,
} from "@finances/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, FlaskConical } from "../../ui/icons.ts";
import { Notice } from "../../ui/notice.tsx";
import { AccountPanel } from "./account-panel.tsx";
import { Activity } from "./activity.tsx";
import { MonthPicker } from "./month-picker.tsx";

export const demoMonth = "2026-11";

function MonthlyActivity({
  client,
  accountId,
  card,
  month,
}: {
  client: FinancesClient;
  accountId: string;
  card: boolean;
  month: string;
}) {
  const review = useQuery(monthReviewQueryOptions(client, accountId, month));

  return (
    <div className="activity-stack">
      {review.isPending && <Notice>Loading monthly activity…</Notice>}
      {review.isError && (
        <Notice tone="error" onRetry={() => void review.refetch()}>
          {review.data
            ? "Could not refresh monthly activity. Showing the last loaded records."
            : "Could not load monthly activity."}
        </Notice>
      )}
      {review.data && <Activity review={review.data} card={card} month={month} />}
    </div>
  );
}

export function MonthlyReviewScreen({ client }: { client: FinancesClient }) {
  const [month, setMonth] = useState(demoMonth);
  const [accountId, setAccountId] = useState<string>();
  const accounts = useQuery(accountsQueryOptions(client));
  const availableAccounts = accounts.data?.accounts ?? [];
  const account =
    availableAccounts.find((item) => item.id === accountId) ??
    availableAccounts.find((item) => item.kind === "bank") ??
    availableAccounts[0];

  return (
    <>
      <header className="app-header">
        <div className="shell header-inner">
          <div className="wordmark">
            <span className="brand-icon">
              <BookOpen size={19} aria-hidden="true" />
            </span>
            Finances
          </div>
          <div className="demo-badge">
            <FlaskConical size={15} aria-hidden="true" />
            Synthetic local demo
          </div>
        </div>
      </header>
      <main className="shell review">
        <div className="review-heading">
          <h1>Monthly review</h1>
          <MonthPicker month={month} onChange={setMonth} />
        </div>
        <div className="account-notices">
          {accounts.isPending && <Notice>Loading accounts…</Notice>}
          {accounts.isError && (
            <Notice tone="error" onRetry={() => void accounts.refetch()}>
              {accounts.data
                ? "Could not refresh accounts. Showing the last loaded accounts."
                : "Could not load accounts."}
            </Notice>
          )}
          {!!accounts.data?.issues.length && (
            <Notice tone="warning">
              <strong>Account data is incomplete.</strong> Some accounts or balances may be missing.
            </Notice>
          )}
          {accounts.data && !account && <Notice>No accounts available.</Notice>}
        </div>
        {account && (
          <div className="review-grid">
            <AccountPanel accounts={availableAccounts} account={account} onSelect={setAccountId} />
            <MonthlyActivity
              client={client}
              accountId={account.id}
              card={account.kind === "credit_card"}
              month={month}
            />
          </div>
        )}
      </main>
    </>
  );
}

import {
  accountsQueryOptions,
  monthReviewQueryOptions,
  type FinancesClient,
} from "@finances/client";
import { useFinancesTranslation } from "@finances/i18n";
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
  const { t } = useFinancesTranslation();
  const review = useQuery(monthReviewQueryOptions(client, accountId, month));

  return (
    <div className="activity-stack">
      {review.isPending && <Notice>{t("activity.loading")}</Notice>}
      {review.isError && (
        <Notice tone="error" onRetry={() => void review.refetch()}>
          {review.data ? t("activity.refreshError") : t("activity.loadError")}
        </Notice>
      )}
      {review.data && <Activity review={review.data} card={card} month={month} />}
    </div>
  );
}

export function MonthlyReviewScreen({ client }: { client: FinancesClient }) {
  const { t } = useFinancesTranslation();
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
            {t("app.name")}
          </div>
          <div className="demo-badge">
            <FlaskConical size={15} aria-hidden="true" />
            {t("app.demo")}
          </div>
        </div>
      </header>
      <main className="shell review">
        <div className="review-heading">
          <h1>{t("review.title")}</h1>
          <MonthPicker month={month} onChange={setMonth} />
        </div>
        <div className="account-notices">
          {accounts.isPending && <Notice>{t("accounts.loading")}</Notice>}
          {accounts.isError && (
            <Notice tone="error" onRetry={() => void accounts.refetch()}>
              {accounts.data ? t("accounts.refreshError") : t("accounts.loadError")}
            </Notice>
          )}
          {!!accounts.data?.issues.length && (
            <Notice tone="warning">
              <strong>{t("accounts.incomplete")}</strong> {t("accounts.incompleteDetail")}
            </Notice>
          )}
          {accounts.data && !account && <Notice>{t("accounts.empty")}</Notice>}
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

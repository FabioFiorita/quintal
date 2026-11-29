import type { MonthReview } from "@finances/contracts";
import { useFinancesTranslation } from "@finances/i18n";
import { ReceiptText } from "../../ui/icons.ts";
import { Notice } from "../../ui/notice.tsx";
import { formatAmount, formatDay, formatMonth } from "./format.ts";

type Transaction = MonthReview["transactions"][number];
type Bill = MonthReview["bills"][number];

function Statements({ bills }: { bills: readonly Bill[] }) {
  const { t, locale } = useFinancesTranslation();
  return (
    <section className="surface ledger" aria-labelledby="statements-heading">
      <header className="ledger-heading">
        <span className="icon-tile">
          <ReceiptText size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 id="statements-heading">{t("statements.title")}</h2>
          <p>{t("statements.issuerAmounts")}</p>
        </div>
      </header>
      {bills.length ? (
        <ul className="statement-list">
          {bills.map((bill) => (
            <li key={bill.id} className="statement-row">
              <time dateTime={bill.dueDate}>
                {t("statements.due", { date: formatDay(locale, bill.dueDate) })}
              </time>
              <strong className="money">{formatAmount(locale, bill.amount, bill.currency)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state" role="status">
          {t("statements.empty")}
        </p>
      )}
    </section>
  );
}

export function Activity({
  review,
  month,
  card,
}: {
  review: MonthReview;
  month: string;
  card: boolean;
}) {
  const { t, locale } = useFinancesTranslation();
  const bills = review.bills.toSorted((a, b) => a.dueDate.localeCompare(b.dueDate));
  const statements = new Map(bills.map((bill) => [bill.id, bill]));
  const transactions = review.transactions.toSorted((a, b) => b.date.localeCompare(a.date));
  const statusLabels: Record<Transaction["status"], string> = {
    POSTED: t("transaction.posted"),
    PENDING: t("transaction.pending"),
    UNKNOWN: t("transaction.unknownStatus"),
  };
  const typeLabels: Record<Transaction["type"], string> = {
    DEBIT: t("transaction.debit"),
    CREDIT: t("transaction.credit"),
    UNKNOWN: t("transaction.unknownType"),
  };
  const issueDetails = new Map([
    ["transactions_incomplete", t("activity.transactionsIncomplete")],
    ["bills_incomplete", t("activity.statementsIncomplete")],
    ["invalid_transaction_date", t("activity.invalidTransactionDate")],
    ["invalid_bill_date", t("activity.invalidStatementDate")],
    ["unassigned_card_activity", t("activity.unassignedCardActivity")],
  ]);
  const issues = [
    ...new Set(review.issues.map((issue) => issueDetails.get(issue) ?? t("activity.unknownIssue"))),
  ];

  function statementLabel(billId: string | null) {
    if (billId === null) return t("statements.unlinked");
    const bill = statements.get(billId);
    return bill
      ? t("statements.linked", { date: formatDay(locale, bill.dueDate) })
      : t("statements.linkUnavailable");
  }

  return (
    <>
      {review.issues.length > 0 && (
        <Notice tone="warning">
          <strong>{t("activity.incomplete")}</strong> {issues.join(" ")}
        </Notice>
      )}
      {card && <Statements bills={bills} />}
      <section className="surface ledger" aria-labelledby="activity-heading">
        <header className="ledger-heading">
          <div>
            <h2 id="activity-heading">{card ? t("activity.card") : t("activity.bank")}</h2>
            <p>{formatMonth(locale, month)}</p>
          </div>
          <span className="row-count">{t("activity.count", { count: transactions.length })}</span>
        </header>
        {transactions.length ? (
          <>
            <div className="transaction-head transaction-grid" aria-hidden="true">
              <span>{t("activity.description")}</span>
              <span>{t("activity.date")}</span>
              <span>{t("activity.status")}</span>
              <span>{t("activity.amount")}</span>
            </div>
            <ul aria-label={t("activity.transactions")} className="transactions">
              {transactions.map((item) => (
                <li className="transaction-grid transaction-row" key={item.id}>
                  <div className="transaction-description">
                    <strong>{item.description}</strong>
                    <span>
                      {typeLabels[item.type]}
                      {card && <> · {statementLabel(item.billId)}</>}
                    </span>
                  </div>
                  <time dateTime={item.date}>{formatDay(locale, item.date)}</time>
                  <span
                    className={`transaction-status transaction-status--${item.status.toLowerCase()}`}
                  >
                    {statusLabels[item.status]}
                  </span>
                  <strong className="money">
                    {formatAmount(locale, item.amount, item.currency)}
                  </strong>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="empty-state" role="status">
            {t("activity.empty")}
          </p>
        )}
      </section>
    </>
  );
}

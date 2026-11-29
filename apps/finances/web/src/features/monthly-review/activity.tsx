import type { MonthReview } from "@finances/contracts";
import { ReceiptText } from "../../ui/icons.ts";
import { Notice } from "../../ui/notice.tsx";
import { formatAmount, formatDay, formatMonth } from "./format.ts";

type Transaction = MonthReview["transactions"][number];
type Bill = MonthReview["bills"][number];

const statusLabels: Record<Transaction["status"], string> = {
  POSTED: "Posted",
  PENDING: "Pending",
  UNKNOWN: "Unknown",
};

const typeLabels: Record<Transaction["type"], string> = {
  DEBIT: "Debit",
  CREDIT: "Credit",
  UNKNOWN: "Unknown type",
};

const issueDetails = new Map([
  ["transactions_incomplete", "Some transactions may be missing."],
  ["bills_incomplete", "Some statement details may be missing."],
  ["invalid_transaction_date", "Transactions with unreadable dates were omitted."],
  ["invalid_bill_date", "Statements with unreadable due dates were omitted."],
  ["unassigned_card_activity", "Some card activity has no statement assignment."],
]);

function statementLabel(billId: string | null, statements: ReadonlyMap<string, Bill>) {
  if (billId === null) return "No linked statement in this review";
  const bill = statements.get(billId);
  return bill ? `Statement due ${formatDay(bill.dueDate)}` : "Linked statement details unavailable";
}

function Statements({ bills }: { bills: readonly Bill[] }) {
  return (
    <section className="surface ledger" aria-labelledby="statements-heading">
      <header className="ledger-heading">
        <span className="icon-tile">
          <ReceiptText size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 id="statements-heading">Card statements</h2>
          <p>Amounts due reported by the issuer</p>
        </div>
      </header>
      {bills.length ? (
        <ul className="statement-list">
          {bills.map((bill) => (
            <li key={bill.id} className="statement-row">
              <span>
                Due <time dateTime={bill.dueDate}>{formatDay(bill.dueDate)}</time>
              </span>
              <strong className="money">{formatAmount(bill.amount, bill.currency)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state" role="status">
          No statement details for this month.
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
  const bills = review.bills.toSorted((a, b) => a.dueDate.localeCompare(b.dueDate));
  const statements = new Map(bills.map((bill) => [bill.id, bill]));
  const transactions = review.transactions.toSorted((a, b) => b.date.localeCompare(a.date));
  const issues = [
    ...new Set(
      review.issues.map((issue) => issueDetails.get(issue) ?? "Some records may be missing."),
    ),
  ];

  return (
    <>
      {review.issues.length > 0 && (
        <Notice tone="warning">
          <strong>Month data is incomplete.</strong> {issues.join(" ")}
        </Notice>
      )}
      {card && <Statements bills={bills} />}
      <section className="surface ledger" aria-labelledby="activity-heading">
        <header className="ledger-heading">
          <div>
            <h2 id="activity-heading">{card ? "Card activity" : "Bank activity"}</h2>
            <p>{formatMonth(month)}</p>
          </div>
          <span className="row-count">
            {transactions.length} {transactions.length === 1 ? "transaction" : "transactions"}
          </span>
        </header>
        {transactions.length ? (
          <>
            <div className="transaction-head transaction-grid" aria-hidden="true">
              <span>Description</span>
              <span>Date</span>
              <span>Status</span>
              <span>Amount</span>
            </div>
            <ul aria-label="Transactions" className="transactions">
              {transactions.map((item) => (
                <li className="transaction-grid transaction-row" key={item.id}>
                  <div className="transaction-description">
                    <strong>{item.description}</strong>
                    <span>
                      {typeLabels[item.type]}
                      {card && <> · {statementLabel(item.billId, statements)}</>}
                    </span>
                  </div>
                  <time dateTime={item.date}>{formatDay(item.date)}</time>
                  <span
                    className={`transaction-status transaction-status--${item.status.toLowerCase()}`}
                  >
                    {statusLabels[item.status]}
                  </span>
                  <strong className="money">{formatAmount(item.amount, item.currency)}</strong>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="empty-state" role="status">
            No transactions for this month.
          </p>
        )}
      </section>
    </>
  );
}

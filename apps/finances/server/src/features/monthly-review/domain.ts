interface VersionedRecord {
  id: string;
  updatedAt: string | null;
}

interface Account extends VersionedRecord {
  name: string;
  kind: "bank" | "credit_card";
  balance: number | null;
  currency: string;
}

interface Transaction extends VersionedRecord {
  accountId: string;
  description: string;
  amount: number;
  currency: string;
  date: string;
  status: string;
  type: string;
  billId: string | null;
}

interface Bill extends VersionedRecord {
  accountId: string;
  dueDate: string;
  amount: number;
  currency: string;
}

interface MonthCoverage {
  accountId: string;
  month: string;
  transactionsComplete: boolean;
  billsComplete: boolean;
}

export interface ReviewSource {
  accounts: readonly Account[];
  accountsComplete: boolean;
  transactions: readonly Transaction[];
  bills: readonly Bill[];
  coverage: readonly MonthCoverage[];
}

function updateTime(record: VersionedRecord) {
  const parsed = Date.parse(record.updatedAt ?? "");
  return Number.isFinite(parsed) ? parsed : -Infinity;
}

function latestById<Record extends VersionedRecord>(records: readonly Record[]) {
  const latest = new Map<string, Record>();
  for (const record of records) {
    const previous = latest.get(record.id);
    if (!previous || updateTime(record) > updateTime(previous)) latest.set(record.id, record);
  }
  return [...latest.values()];
}

function validCalendarDate(date: string) {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function listAccounts(source: ReviewSource) {
  return {
    accounts: latestById(source.accounts).map(
      ({ id, name, kind, balance, currency, updatedAt }) => ({
        id,
        name,
        kind,
        balance,
        currency,
        updatedAt,
      }),
    ),
    issues: source.accountsComplete ? [] : ["accounts_incomplete"],
  };
}

function projectTransaction(transaction: Transaction, billId: string | null) {
  const { id, description, date, amount, currency, status, type } = transaction;
  return {
    id,
    description,
    date,
    amount,
    currency,
    status: status === "POSTED" || status === "PENDING" ? status : "UNKNOWN",
    type: type === "DEBIT" || type === "CREDIT" ? type : "UNKNOWN",
    billId,
  } as const;
}

export function reviewMonth(source: ReviewSource, accountId: string, month: string) {
  const account = latestById(source.accounts.filter(({ id }) => id === accountId))[0];
  if (!account) return undefined;

  const coverage = source.coverage.find(
    (entry) => entry.accountId === accountId && entry.month === month,
  );
  const isCard = account.kind === "credit_card";
  const issues = new Set<string>();
  if (!coverage?.transactionsComplete) issues.add("transactions_incomplete");
  if (isCard && !coverage?.billsComplete) issues.add("bills_incomplete");

  const accountBills = isCard
    ? latestById(source.bills.filter((bill) => bill.accountId === accountId))
    : [];
  const validBills = new Map<string, Bill>();
  for (const bill of accountBills) {
    if (validCalendarDate(bill.dueDate)) validBills.set(bill.id, bill);
    else issues.add("invalid_bill_date");
  }
  const bills = [...validBills.values()]
    .filter(({ dueDate }) => dueDate.slice(0, 7) === month)
    .map(({ id, dueDate, amount, currency }) => ({ id, dueDate, amount, currency }))
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  const monthBillIds = new Set(bills.map(({ id }) => id));

  const accountTransactions = latestById(
    source.transactions.filter((transaction) => transaction.accountId === accountId),
  );
  const transactions: ReturnType<typeof projectTransaction>[] = [];
  for (const transaction of accountTransactions) {
    if (!validCalendarDate(transaction.date)) {
      issues.add("invalid_transaction_date");
      continue;
    }
    const reportedBill = transaction.billId;
    const matchedBill =
      reportedBill !== null && monthBillIds.has(reportedBill) ? reportedBill : null;
    if (transaction.date.slice(0, 7) !== month && matchedBill === null) continue;
    if (isCard && (reportedBill === null || !validBills.has(reportedBill))) {
      issues.add("unassigned_card_activity");
    }
    transactions.push(projectTransaction(transaction, matchedBill));
  }
  transactions.sort((left, right) => right.date.localeCompare(left.date));

  return { transactions, bills, issues: [...issues] };
}

# Finances demo API

Run `pnpm --filter @finances/server dev` from the workspace root. The local
Worker reads synthetic records held in memory. The demo is anchored on
November 29, 2026 and October 2026 is its latest complete month. November
contains partial activity, including pending transactions.

| Read                                             | Demo path                                    |
| ------------------------------------------------ | -------------------------------------------- |
| List accounts                                    | `GET /api/accounts`                          |
| Review checking activity                         | `GET /api/accounts/demo-bank/months/2026-10` |
| Review card activity and statements              | `GET /api/accounts/demo-card/months/2026-10` |
| Review a covered month with no checking activity | `GET /api/accounts/demo-bank/months/2026-09` |

The month uses calendar dates. Card reviews include statements due during
that month, transactions dated in that month, and transactions explicitly
linked to one of those statements by the provider. A transaction's `billId`
refers only to a returned statement for the same account. Statement amounts
and transaction amounts keep their source units, signs, and currencies. The
API preserves posted and pending statuses for callers to display separately.

| Issue code                 | Meaning                                                                          |
| -------------------------- | -------------------------------------------------------------------------------- |
| `accounts_incomplete`      | The account listing may be partial.                                              |
| `transactions_incomplete`  | The source lacks complete transaction coverage for this account and month.       |
| `bills_incomplete`         | The source lacks complete statement coverage for this card and month.            |
| `invalid_transaction_date` | The source reported an unusable calendar date for a transaction on this account. |
| `invalid_bill_date`        | The source reported an unusable due date for a statement on this card.           |
| `unassigned_card_activity` | A returned transaction has no verified statement for this card.                  |

An empty month with coverage issues represents unknown activity. Requests
for invalid months return HTTP 400. Requests for unknown accounts return
HTTP 404. Responses use `Cache-Control: no-store`.

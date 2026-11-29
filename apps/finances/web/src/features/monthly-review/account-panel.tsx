import type { AccountsResponse } from "@finances/contracts";
import { ChevronDown, CreditCard, Landmark } from "../../ui/icons.ts";
import { formatAmount, formatSnapshot } from "./format.ts";

export function AccountPanel({
  accounts,
  account,
  onSelect,
}: {
  accounts: AccountsResponse["accounts"];
  account: AccountsResponse["accounts"][number];
  onSelect: (id: string) => void;
}) {
  const card = account.kind === "credit_card";
  const Icon = card ? CreditCard : Landmark;

  return (
    <section className="account-panel surface" aria-label="Account details">
      <div className="account-select">
        <label htmlFor="review-account" className="field-label">
          Account
        </label>
        <div className="select-control">
          <select
            id="review-account"
            value={account.id}
            onChange={(event) => onSelect(event.currentTarget.value)}
          >
            {accounts.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
      </div>
      <div className="account-snapshot">
        <div className="account-kind">
          <span className="icon-tile">
            <Icon size={18} aria-hidden="true" />
          </span>
          {card ? "Credit card" : "Bank account"}
        </div>
        <dl>
          <dt>Reported balance</dt>
          <dd className="account-balance">
            {account.balance === null
              ? "Unavailable"
              : formatAmount(account.balance, account.currency)}
          </dd>
          <dd className="snapshot-time">
            {account.updatedAt ? (
              <>
                Updated{" "}
                <time dateTime={account.updatedAt}>{formatSnapshot(account.updatedAt)}</time>
              </>
            ) : (
              "Update time unavailable"
            )}
          </dd>
        </dl>
      </div>
    </section>
  );
}

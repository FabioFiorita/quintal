import type { AccountsResponse } from "@finances/contracts";
import { useFinancesTranslation } from "@finances/i18n";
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
  const { t, locale } = useFinancesTranslation();
  const card = account.kind === "credit_card";
  const Icon = card ? CreditCard : Landmark;

  return (
    <section className="account-panel surface" aria-label={t("account.details")}>
      <div className="account-select">
        <label htmlFor="review-account" className="field-label">
          {t("account.label")}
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
          {card ? t("account.creditCard") : t("account.bank")}
        </div>
        <dl>
          <dt>{t("account.balance")}</dt>
          <dd className="account-balance">
            {account.balance === null
              ? t("account.balanceUnavailable")
              : formatAmount(locale, account.balance, account.currency)}
          </dd>
          <dd className="snapshot-time">
            {account.updatedAt ? (
              <time dateTime={account.updatedAt}>
                {t("account.updated", { timestamp: formatSnapshot(locale, account.updatedAt) })}
              </time>
            ) : (
              t("account.updateUnavailable")
            )}
          </dd>
        </dl>
      </div>
    </section>
  );
}

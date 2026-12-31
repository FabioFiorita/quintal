import { subscriptionSummary } from "@quintal/subscriptions/client";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { SettingsGroup, SettingsRow } from "@quintal/ui/web";
import { useSubscription, useSubscriptionManagement } from "@tastik/client";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { CreditCardIcon } from "../../ui/icons.ts";

export function SubscriptionPanel() {
  const { t, locale } = useLanguage();
  const management = useSubscriptionManagement().data;
  const { active, plan, status } = subscriptionSummary({
    t,
    locale,
    subscription: useSubscription().data,
    management,
    none: t("account.notSubscribed"),
  });
  const manageUrl = management?.url ?? null;
  if (active === undefined) return null;
  let row: ReactNode;
  if (!active) {
    row = (
      <SettingsRow
        icon={<CreditCardIcon />}
        title={status}
        action={
          <Link to="/subscribe" className={buttonVariants({ variant: "outline" })}>
            {t("paywall.subscribe")}
          </Link>
        }
      />
    );
  } else {
    row = (
      <SettingsRow
        icon={<CreditCardIcon />}
        title={plan ?? status ?? t("account.subscribed")}
        description={plan && status ? status : undefined}
        action={
          manageUrl === null ? undefined : (
            <ManageSubscription url={manageUrl} label={t("account.manage")} />
          )
        }
      />
    );
  }
  return <SettingsGroup>{row}</SettingsGroup>;
}

export function ManageSubscription({ url, label }: { url: string; label?: string }) {
  const { t } = useLanguage();
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={label === undefined ? undefined : t("subscription.manage")}
      className={buttonVariants({ variant: "outline" })}
    >
      {label ?? t("subscription.manage")} <span aria-hidden="true">↗</span>
    </a>
  );
}

import { StorePaywall } from "@quintal/subscriptions/mobile";
import {
  usePaywallList,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useCloseWhenSubscribed, useLanguage } from "../../ui/index.ts";
import { AccountButton } from "../account/button.tsx";
import { problemMessage } from "../lists/problems.ts";

export function SubscribeScreen() {
  useCloseWhenSubscribed(useSubscription().data?.active === true, "account");
  return <PaywallScreen />;
}

export function PaywallScreen({
  accountHeader = true,
  onSubscribed,
}: {
  accountHeader?: boolean;
  onSubscribed?: () => void;
}) {
  const { t } = useLanguage();
  const { analytics, purchases, starterList } = useIntegrations();
  const list = usePaywallList(starterList, t("paywall.yourLists"));
  return (
    <StorePaywall
      prefix="tastik"
      session={useSession().data}
      purchases={purchases}
      variables={list === undefined ? undefined : { list }}
      check={useRefreshSubscription()}
      analytics={analytics}
      translate={(key, values) => t(key, values)}
      checkFailure={(error) => problemMessage(t, error)}
      accountButton={accountHeader ? <AccountButton /> : null}
      onSubscribed={onSubscribed}
    />
  );
}

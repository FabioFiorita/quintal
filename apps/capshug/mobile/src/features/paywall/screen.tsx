import { useMedicines, useRefreshSubscription, useSession, useSubscription } from "@capshug/client";
import { StorePaywall } from "@quintal/subscriptions/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import { useCloseWhenSubscribed, useFirstInStack, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../account/problems.ts";
import { AccountButton } from "../account/tab-header.tsx";
import { useFirstMedicineKept } from "../onboarding/first-medicine.ts";
import { useEntry, useNoteFirstPlanBought } from "./entry-gate.tsx";

export function SubscribeScreen() {
  const subscribed = useSubscription().data?.active === true;
  const first = useFirstInStack();
  const { reads } = useEntry();
  useCloseWhenSubscribed(subscribed || (first && reads), "account");
  return <PaywallScreen />;
}

function usePaywallMedicine() {
  const { t } = useLanguage();
  const kept = useFirstMedicineKept();
  const medicines = useMedicines();
  if (kept) return kept.name;
  if (kept === undefined || medicines.isPending) return undefined;
  const active = medicines.data?.find(({ status, finished }) => status === "active" && !finished);
  return active?.name ?? t("paywall.yourMedicines");
}

export function PaywallScreen({
  accountHeader = true,
  onSubscribed,
}: {
  accountHeader?: boolean;
  onSubscribed?: () => void;
}) {
  const { t } = useLanguage();
  const { analytics, purchases } = useIntegrations();
  const medicine = usePaywallMedicine();
  return (
    <StorePaywall
      prefix="capshug"
      session={useSession().data}
      purchases={purchases}
      variables={medicine === undefined ? undefined : { medicine }}
      check={useRefreshSubscription()}
      analytics={analytics}
      translate={(key, values) => t(key, values)}
      checkFailure={(error) => problemMessage(t, error)}
      accountButton={accountHeader ? <AccountButton /> : null}
      onPurchased={useNoteFirstPlanBought()}
      onSubscribed={onSubscribed}
    />
  );
}

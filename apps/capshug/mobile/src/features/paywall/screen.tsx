import {
  purchasesUserId,
  useMedicines,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@capshug/client";
import { StorePaywall, type PaywallText, type PlanChoice } from "@quintal/subscriptions/mobile";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  FloatingHeader,
  Loading,
  StepRow,
  useCloseWhenSubscribed,
  useFirstInStack,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "../account/problems.ts";
import { AccountButton } from "../account/tab-header.tsx";
import { useFirstMedicineKept } from "../onboarding/first-medicine.ts";
import { useEntry, useNoteFirstPlanBought } from "./entry-gate.tsx";

const wording = {
  checkAgain: "paywall.checkAgain",
  notYet: "paywall.notYet",
  purchaseFailed: "paywall.purchaseFailed",
  restoreFailed: "paywall.restoreFailed",
} as const satisfies Record<PaywallText, string>;

function AccountHeader() {
  if (!useFirstInStack()) return null;
  return (
    <FloatingHeader>
      <StepRow left={<AccountButton />} />
    </FloatingHeader>
  );
}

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
  const session = useSession().data;
  const check = useRefreshSubscription();
  const noteFirstPlanBought = useNoteFirstPlanBought();
  const medicine = usePaywallMedicine();
  const loading = <Loading label={t("app.title")} />;
  if (!session || medicine === undefined) return loading;
  const user = purchasesUserId(session);
  return (
    <StorePaywall<PlanChoice>
      prefix="capshug"
      account={user}
      logIn={() => purchases.logIn(user)}
      Paywall={purchases.Paywall}
      variables={{ medicine }}
      check={check}
      funnel={{
        purchaseStarted: (plan) => analytics.purchaseStarted({ period: plan.period }),
        purchaseCompleted: (plan) => {
          analytics.purchaseCompleted({ period: plan.period, free_trial: plan.freeTrial });
          noteFirstPlanBought();
          onSubscribed?.();
        },
        purchasesRestored: () => {
          analytics.purchasesRestored();
          onSubscribed?.();
        },
        subscriptionChecked: (active) => {
          analytics.subscriptionChecked({ active });
          if (active) onSubscribed?.();
        },
      }}
      t={(text) => t(wording[text])}
      checkFailure={(error) => problemMessage(t, error)}
      header={accountHeader ? <AccountHeader /> : null}
      loading={loading}
      failure={(retry) => (
        <ErrorState title={t("paywall.loadFailure")} retryLabel={t("app.retry")} onRetry={retry} />
      )}
    />
  );
}

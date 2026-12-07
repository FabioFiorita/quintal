import {
  purchasesUserId,
  useRefreshSubscription,
  useSession,
  useSubscription,
} from "@capshug/client";
import { StorePaywall, type PaywallText, type PlanChoice } from "@quintal/subscriptions/mobile";
import { Stack, useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { ErrorState, Loading, useCloseWhenSubscribed, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../account/problems.ts";
import { AccountButton } from "../account/tab-header.tsx";
import { useNoteFirstPlanBought } from "./entry-gate.tsx";

const wording = {
  checkAgain: "paywall.checkAgain",
  notYet: "paywall.notYet",
  purchaseFailed: "paywall.purchaseFailed",
  restoreFailed: "paywall.restoreFailed",
} as const satisfies Record<PaywallText, string>;

export function AccountHeader() {
  const router = useRouter();
  if (router.canGoBack()) return null;
  return <Stack.Screen options={{ headerLeft: () => <AccountButton /> }} />;
}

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
  const { analytics, purchases } = useIntegrations();
  const session = useSession().data;
  const check = useRefreshSubscription();
  const noteFirstPlanBought = useNoteFirstPlanBought();
  const loading = <Loading label={t("app.title")} />;
  if (!session) return loading;
  const user = purchasesUserId(session);
  return (
    <StorePaywall<PlanChoice>
      account={user}
      logIn={() => purchases.logIn(user)}
      Paywall={purchases.Paywall}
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
